import { v } from "convex/values"
import { mutation, type MutationCtx } from "./_generated/server"
import { requireMember } from "./model/access"
import { limitTo } from "./model/limits"
import { forgetOnline, presence, showsOnline } from "./model/online"
import { ONLINE_EVERY } from "../lib/online-rules"

/** This sign-in, as the server knows it. Never taken from the browser. */
const mySession = async (ctx: MutationCtx) => (await ctx.auth.getUserIdentity())!.subject

/** Sent every minute while Bondii is on screen. */
export const beat = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    if (!showsOnline(me)) return null
    const session = await mySession(ctx)
    await presence.heartbeat(ctx, session, me.userId, session, ONLINE_EVERY)
    return null
  },
})

/** Sent when Bondii goes off screen. */
export const leave = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await requireMember(ctx)
    await presence.removeRoom(ctx, await mySession(ctx))
    return null
  },
})

/** Lets the people you chat with see when you're here, or stops it at once. */
export const setShown = mutation({
  args: { isShown: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { isShown }) => {
    const me = await requireMember(ctx)
    if (isShown === !me.hidesOnline) return null
    await limitTo(ctx, "editProfile", me.userId)
    await ctx.db.patch("profiles", me._id, { hidesOnline: isShown ? undefined : true })
    if (!isShown) await forgetOnline(ctx, me.userId)
    return null
  },
})
