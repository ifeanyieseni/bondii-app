import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { fail, findProfile, requireMember } from "./model/access"
import { wordsIn } from "./model/game"
import { limitTo } from "./model/limits"
import { notify } from "./model/notify"
import { partOutings } from "./model/outings"
import { findChoice } from "./model/people"
import { findMyRoom } from "./model/rooms"
import { MAX_REPORT_DETAILS, REPORT_REASONS } from "../lib/chat-rules"
import { firstName } from "../lib/people"

/** You stop seeing each other everywhere. They are not told. */
export const block = mutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const me = await requireMember(ctx)
    if (userId === me.userId) fail("You can't block yourself")
    if ((await findProfile(ctx, userId)) === null) fail("This person isn't available")
    const existing = await ctx.db
      .query("blocks")
      .withIndex("by_blocker_and_blocked", (q) =>
        q.eq("blockerId", me.userId).eq("blockedId", userId)
      )
      .unique()
    if (existing !== null) return null
    await ctx.db.insert("blocks", { blockerId: me.userId, blockedId: userId })
    // Both likes go, so unblocking later doesn't quietly reopen the chat.
    for (const choice of [
      await findChoice(ctx, me.userId, userId),
      await findChoice(ctx, userId, me.userId),
    ]) {
      if (choice !== null) await ctx.db.delete("choices", choice._id)
    }
    await partOutings(ctx, me.userId, userId)
    return null
  },
})

export const unblock = mutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const me = await requireMember(ctx)
    const existing = await ctx.db
      .query("blocks")
      .withIndex("by_blocker_and_blocked", (q) =>
        q.eq("blockerId", me.userId).eq("blockedId", userId)
      )
      .unique()
    if (existing !== null) await ctx.db.delete("blocks", existing._id)
    return null
  },
})

/** People you blocked, latest first. */
export const blocked = query({
  args: {},
  returns: v.array(v.object({ userId: v.id("users"), name: v.string() })),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    const blocks = await ctx.db
      .query("blocks")
      .withIndex("by_blocker_and_blocked", (q) => q.eq("blockerId", me.userId))
      .take(200)
    blocks.sort((a, b) => b._creationTime - a._creationTime)
    return await Promise.all(
      blocks.map(async ({ blockedId }) => {
        const profile = await findProfile(ctx, blockedId)
        return { userId: blockedId, name: profile ? firstName(profile.fullName) : "Former member" }
      })
    )
  },
})

/** Tells the Bondii team about someone, or about one message they sent. */
export const report = mutation({
  args: {
    userId: v.id("users"),
    messageId: v.optional(v.id("messages")),
    reason: v.union(...REPORT_REASONS.map(({ id }) => v.literal(id))),
    details: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { userId, messageId, reason, details }) => {
    const me = await requireMember(ctx)
    if (userId === me.userId) fail("You can't report yourself")
    if ((await findProfile(ctx, userId)) === null) fail("This person isn't available")
    if (details.length > MAX_REPORT_DETAILS) {
      fail(`Keep the details under ${MAX_REPORT_DETAILS} characters`)
    }
    let message
    if (messageId !== undefined) {
      const found = await ctx.db.get("messages", messageId)
      // Only words you could see, from the person you are reporting.
      const isMine = found !== null && (await findMyRoom(ctx, me.userId, found.roomId)) !== null
      const body = isMine ? await wordsIn(ctx, found, userId) : null
      if (found === null || body === null) fail("That message isn't available")
      message = { roomId: found.roomId, body, messageId, voice: found.voice }
    }
    await limitTo(ctx, "report", me.userId)
    await ctx.db.insert("reports", {
      reporterId: me.userId,
      reportedId: userId,
      reason,
      details: details.trim(),
      message,
      status: "open",
    })
    await notify(ctx, { kind: "report" })
    return null
  },
})
