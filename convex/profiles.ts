import { v } from "convex/values"
import { mutation } from "./_generated/server"
import { fail, findProfile, requireUserId } from "./model/access"
import { limitTo } from "./model/limits"
import { ACCOUNT_CLOSED } from "../lib/account"
import { isExplicit } from "../lib/chat-rules"
import { getDialCode } from "../lib/locations"
import { MAX_PHOTOS, profileRules, toPhoneNumber } from "../lib/profile-rules"
import { getPhotoError } from "../lib/read-photo"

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
    fullName: v.string(),
    birthDate: v.string(),
    gender: v.string(),
    phoneNumber: v.string(),
    occupation: v.string(),
    country: v.string(),
    region: v.string(),
    interests: v.array(v.string()),
    lookingFor: v.string(),
    photoIds: v.array(v.id("_storage")),
  },
  returns: v.null(),
  handler: async (ctx, { photoIds, ...answers }) => {
    const userId = await requireUserId(ctx)
    // A double tap sends this twice. The first one already saved everything.
    if ((await findProfile(ctx, userId)) !== null) return null

    const checked = profileRules.safeParse(answers)
    if (!checked.success) fail(checked.error.issues[0].message)
    const { phoneNumber, ...profile } = checked.data
    if (isExplicit(`${profile.fullName} ${profile.occupation} ${profile.region}`)) {
      fail("Your profile breaks our community guidelines. Change your name, work or region")
    }

    if (photoIds.length === 0) fail("Add at least one photo")
    if (photoIds.length > MAX_PHOTOS || new Set(photoIds).size !== photoIds.length) {
      fail(`Add up to ${MAX_PHOTOS} different photos`)
    }
    for (const storageId of photoIds) {
      const file = await ctx.db.system.get("_storage", storageId)
      const owner = await ctx.db
        .query("photoOwners")
        .withIndex("by_storage", (q) => q.eq("storageId", storageId))
        .unique()
      if (file === null || owner !== null) fail("That photo can't be used. Add it again")
      const problem = getPhotoError({ type: file.contentType ?? "", size: file.size })
      if (problem) fail(problem)
      await ctx.db.insert("photoOwners", { storageId, userId })
    }

    await ctx.db.insert("profiles", {
      ...profile,
      userId,
      phone: toPhoneNumber(getDialCode(profile.country), phoneNumber),
      photoIds,
    })
    return null
  },
})
