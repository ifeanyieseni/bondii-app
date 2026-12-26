import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { fail, findProfile, requireMember, requireUserId } from "./model/access"
import { limitTo } from "./model/limits"
import { allPhotoIds, claimPhoto, deletePhoto } from "./model/photos"
import { ACCOUNT_CLOSED } from "../lib/account"
import { isExplicit, isSuggestive } from "../lib/chat-rules"
import { getDialCode } from "../lib/locations"
import {
  MAX_PHOTOS,
  profileEditRules,
  profileRules,
  toLocalNumber,
  toPhoneNumber,
} from "../lib/profile-rules"

const editableAnswers = {
  fullName: v.string(),
  gender: v.string(),
  phoneNumber: v.string(),
  occupation: v.string(),
  country: v.string(),
  region: v.string(),
  interests: v.array(v.string()),
  lookingFor: v.string(),
}

function refuseExplicit(profile: { fullName: string; occupation: string; region: string }) {
  const words = `${profile.fullName} ${profile.occupation} ${profile.region}`
  if (isExplicit(words) || isSuggestive(words)) {
    fail("Your profile breaks our community guidelines. Change your name, work or region")
  }
}

/** A one-off address for sending one photo. */
export const createUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx)
    if ((await findProfile(ctx, userId))?.closed) fail(ACCOUNT_CLOSED)
    await limitTo(ctx, "uploadPhoto", userId)
    return await ctx.storage.generateUploadUrl()
  },
})

export const complete = mutation({
  args: { ...editableAnswers, birthDate: v.string(), photoIds: v.array(v.id("_storage")) },
  returns: v.null(),
  handler: async (ctx, { photoIds, ...answers }) => {
    const userId = await requireUserId(ctx)
    // A double tap sends this twice. The first one already saved everything.
    if ((await findProfile(ctx, userId)) !== null) return null

    const checked = profileRules.safeParse(answers)
    if (!checked.success) fail(checked.error.issues[0].message)
    const { phoneNumber, ...profile } = checked.data
    refuseExplicit(profile)

    if (photoIds.length === 0) fail("Add at least one photo")
    if (photoIds.length > MAX_PHOTOS || new Set(photoIds).size !== photoIds.length) {
      fail(`Add up to ${MAX_PHOTOS} different photos`)
    }
    for (const storageId of photoIds) await claimPhoto(ctx, userId, storageId)

    await ctx.db.insert("profiles", {
      ...profile,
      userId,
      phone: toPhoneNumber(getDialCode(profile.country), phoneNumber),
      photoIds: [],
      pendingPhotoIds: photoIds,
    })
    return null
  },
})

/** Your own answers, with the private ones, to fill in the edit page. */
export const mine = query({
  args: {},
  returns: v.object({
    ...editableAnswers,
    birthDate: v.string(),
    photos: v.array(
      v.object({ id: v.id("_storage"), url: v.union(v.string(), v.null()), isApproved: v.boolean() })
    ),
    photoNote: v.union(v.string(), v.null()),
  }),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    return {
      fullName: me.fullName,
      birthDate: me.birthDate,
      gender: me.gender,
      phoneNumber: toLocalNumber(getDialCode(me.country), me.phone),
      occupation: me.occupation,
      country: me.country,
      region: me.region,
      interests: me.interests,
      lookingFor: me.lookingFor,
      photos: await Promise.all(
        allPhotoIds(me).map(async (id) => ({
          id,
          url: await ctx.storage.getUrl(id),
          isApproved: me.photoIds.includes(id),
        }))
      ),
      photoNote: me.photoNote ?? null,
    }
  },
})

export const update = mutation({
  args: editableAnswers,
  returns: v.null(),
  handler: async (ctx, answers) => {
    const me = await requireMember(ctx)
    await limitTo(ctx, "editProfile", me.userId)
    const checked = profileEditRules.safeParse(answers)
    if (!checked.success) fail(checked.error.issues[0].message)
    const { phoneNumber, ...profile } = checked.data
    refuseExplicit(profile)
    await ctx.db.patch("profiles", me._id, {
      ...profile,
      phone: toPhoneNumber(getDialCode(profile.country), phoneNumber),
    })
    return null
  },
})

/** Adds a photo. Only you and the team see it until it is approved. */
export const addPhoto = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const me = await requireMember(ctx)
    if (allPhotoIds(me).length >= MAX_PHOTOS) fail(`You can have up to ${MAX_PHOTOS} photos`)
    await claimPhoto(ctx, me.userId, storageId)
    await ctx.db.patch("profiles", me._id, {
      pendingPhotoIds: [...(me.pendingPhotoIds ?? []), storageId],
      photoNote: undefined,
    })
    return null
  },
})

export const removePhoto = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const me = await requireMember(ctx)
    if (!allPhotoIds(me).includes(storageId)) return null // Already gone.
    if (allPhotoIds(me).length === 1) fail("Keep at least one photo. Add another one first")
    await ctx.db.patch("profiles", me._id, {
      photoIds: me.photoIds.filter((id) => id !== storageId),
      pendingPhotoIds: me.pendingPhotoIds?.filter((id) => id !== storageId),
    })
    await deletePhoto(ctx, storageId)
    return null
  },
})

/** Puts an approved photo first, where other members see it. */
export const makeMainPhoto = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const me = await requireMember(ctx)
    if (!me.photoIds.includes(storageId)) fail("This photo hasn't been approved yet")
    await ctx.db.patch("profiles", me._id, {
      photoIds: [storageId, ...me.photoIds.filter((id) => id !== storageId)],
    })
    return null
  },
})
