import { getAuthUserId } from "@convex-dev/auth/server"
import { vGoogleProfile } from "@convex-dev/auth/methods/google/server"
import { v } from "convex/values"
import { components } from "./_generated/api"
import { env, internalMutation, query } from "./_generated/server"
import { fail, findProfile, isTeam } from "./model/access"

export const createUser = internalMutation({
  args: {
    method: v.object({ name: v.literal("emailPassword"), profile: v.object({}) }),
  },
  returns: v.id("users"),
  handler: async (ctx) => await ctx.db.insert("users", {}),
})

/**
 * Runs the first time someone uses a Google account here. If they already joined
 * with the same email and a password, they get that account, not a second one.
 */
export const createGoogleUser = internalMutation({
  args: { method: v.object({ name: v.literal("google"), profile: vGoogleProfile }) },
  returns: v.id("users"),
  handler: async (ctx, { method: { profile } }) => {
    if (!profile.email || !profile.emailVerified) {
      fail("Confirm your email with Google first, then try again")
    }
    const found = await ctx.runMutation(components.authEmail.verifiedEmails.lookupEmail, {
      email: profile.email,
    })
    if (!found.success) {
      if (found.userError.error === "RATE_LIMITED") fail("Too many tries. Try again in a few minutes")
      return await ctx.db.insert("users", {})
    }
    // Google only vouches for who owns an address today when it runs the mailbox.
    // For any other address, the password is the proof.
    const isGoogleMailbox =
      /@(gmail|googlemail)\.com$/i.test(profile.email) || profile.hostedDomain !== undefined
    const userId = ctx.db.normalizeId("users", found.userId)
    if (!isGoogleMailbox || userId === null) {
      fail("There is already an account with this email. Log in with your password")
    }
    return userId
  },
})

/** Which extra ways to log in are set up. */
export const signInOptions = query({
  args: {},
  returns: v.object({ google: v.boolean() }),
  handler: async () => ({
    google: env.AUTH_GOOGLE_CLIENT_ID.endsWith(".apps.googleusercontent.com"),
  }),
})

/** The person signed in, or null. `name` stays null until the profile is done. */
export const me = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      name: v.union(v.string(), v.null()),
      photoUrl: v.union(v.string(), v.null()),
      isPhotoApproved: v.boolean(),
      userId: v.id("users"),
      isClosed: v.boolean(),
      isTeam: v.boolean(),
    })
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx)
    const user = userId === null ? null : await ctx.db.get("users", userId)
    if (user === null) return null
    const profile = await findProfile(ctx, user._id)
    if (profile === null) {
      return { name: null, photoUrl: null, isPhotoApproved: false, userId: user._id, isClosed: false, isTeam: false }
    }
    // You see your own photo while it waits to be checked. Nobody else does.
    const photoId = profile.photoIds[0] ?? profile.pendingPhotoIds?.[0]
    return {
      name: profile.fullName,
      photoUrl: photoId ? await ctx.storage.getUrl(photoId) : null,
      isPhotoApproved: profile.photoIds.length > 0,
      userId: user._id,
      isClosed: profile.closed !== undefined,
      isTeam: await isTeam(ctx, profile),
    }
  },
})
