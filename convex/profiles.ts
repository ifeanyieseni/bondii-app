import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { fail, findProfile, requireMember, requireUserId } from "./model/access"
import { limitTo } from "./model/limits"
import { refuseSexualWords } from "./model/moderation"
import { allPhotoIds, claimPhoto, deletePhoto } from "./model/photos"
import { ACCOUNT_CLOSED } from "../lib/account"
import {
  allOf,
  MAX_PHOTOS,
  profileEditRules,
  profileRules,
} from "../lib/profile-rules"

const editableAnswers = {
  fullName: v.string(),
  gender: v.string(),
  occupation: v.optional(v.string()),
  country: v.string(),
  region: v.string(),
  interests: v.array(v.string()),
  lookingFor: v.array(v.string()),
}
const editPageAnswers = {
  about: v.optional(v.string()),
  availability: v.array(v.string()),
  hangoutIdeas: v.array(v.string()),
  vibe: v.array(v.string()),
}
// Pages opened before a change still send a phone number, which is not kept, and one word for lookingFor.
const sentAnswers = {
  ...editableAnswers,
  lookingFor: v.union(v.array(v.string()), v.string()),
  phoneNumber: v.optional(v.string()),
}

const refuseExplicit = (profile: {
  fullName: string
  about?: string
  occupation?: string
  region: string
}) => {
  const { fullName, about = "", occupation = "", region } = profile
  refuseSexualWords([fullName, about, occupation, region], "profile")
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
  args: {
    ...sentAnswers,
    interests: v.optional(v.array(v.string())),
    birthDate: v.string(),
    photoIds: v.array(v.id("_storage")),
  },
  returns: v.null(),
  handler: async (ctx, { photoIds, ...answers }) => {
    const userId = await requireUserId(ctx)
    // A double tap sends this twice. The first one already saved everything.
    if ((await findProfile(ctx, userId)) !== null) return null

    const checked = profileRules.safeParse({
      ...answers,
      interests: answers.interests ?? [],
      lookingFor: allOf(answers.lookingFor),
    })
    if (!checked.success) fail(checked.error.issues[0].message)
    const profile = checked.data
    refuseExplicit(profile)

    if (photoIds.length === 0) fail("Add at least one photo")
    if (photoIds.length > MAX_PHOTOS || new Set(photoIds).size !== photoIds.length) {
      fail(`Add up to ${MAX_PHOTOS} different photos`)
    }
    for (const storageId of photoIds) await claimPhoto(ctx, userId, storageId)

    await ctx.db.insert("profiles", {
      ...profile,
      userId,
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
    ...editPageAnswers,
    birthDate: v.string(),
    photos: v.array(
      v.object({ id: v.id("_storage"), url: v.union(v.string(), v.null()), isApproved: v.boolean() })
    ),
    photoNote: v.union(v.string(), v.null()),
    isPaused: v.boolean(),
    showsOnline: v.boolean(),
  }),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    return {
      fullName: me.fullName,
      birthDate: me.birthDate,
      gender: me.gender,
      occupation: me.occupation,
      country: me.country,
      region: me.region,
      interests: me.interests,
      lookingFor: allOf(me.lookingFor),
      about: me.about,
      availability: me.availability ?? [],
      hangoutIdeas: me.hangoutIdeas ?? [],
      vibe: me.vibe ?? [],
      photos: await Promise.all(
        allPhotoIds(me).map(async (id) => ({
          id,
          url: await ctx.storage.getUrl(id),
          isApproved: me.photoIds.includes(id),
        }))
      ),
      photoNote: me.photoNote ?? null,
      isPaused: me.pausedAt !== undefined,
      showsOnline: !me.hidesOnline,
    }
  },
})

export const update = mutation({
  args: { ...sentAnswers, ...v.object(editPageAnswers).partial().fields },
  returns: v.null(),
  handler: async (ctx, answers) => {
    const me = await requireMember(ctx)
    await limitTo(ctx, "editProfile", me.userId)
    const checked = profileEditRules.safeParse({ ...answers, lookingFor: allOf(answers.lookingFor) })
    if (!checked.success) fail(checked.error.issues[0].message)
    const profile = checked.data
    refuseExplicit(profile)
    // Named here so that clearing them, and the old phone number, really removes them.
    const { about, occupation } = profile
    await ctx.db.patch("profiles", me._id, { ...profile, about, occupation, phone: undefined })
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
