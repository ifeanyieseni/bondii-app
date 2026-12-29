import { v } from "convex/values"
import { components, internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { answersIn } from "./model/game"
import { limitTo } from "./model/limits"
import { forgetOnline } from "./model/online"
import { dropOut, outingsBy } from "./model/outings"
import { unusedTickets } from "./model/payments"
import { allPhotoIds, deletePhoto } from "./model/photos"
import { premiumUntil } from "./model/premium"
import { findOutingOf } from "./model/rooms"
import { eraseMessage } from "./model/voice"
import { DELETE_WORD } from "../lib/account"

const BATCH = 100

/** Takes a break, or comes back. New people can't find you meanwhile, and your chats stay. */
export const setPaused = mutation({
  args: { isPaused: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { isPaused }) => {
    const me = await requireMember(ctx)
    if (isPaused === (me.pausedAt !== undefined)) return null
    await limitTo(ctx, "pauseAccount", me.userId)
    if (isPaused) {
      // Strangers can join a hangout, so its host can't be out of sight.
      const hosting = [
        ...(await outingsBy(ctx, me.userId, "pending")),
        ...(await outingsBy(ctx, me.userId, "upcoming")),
      ]
      if (hosting.length > 0) {
        fail(`You're hosting ${hosting[0].title}. Cancel it first, or pause once it has started`)
      }
    }
    await ctx.db.patch("profiles", me._id, { pausedAt: isPaused ? Date.now() : undefined })
    return null
  },
})

/** Someone who only ever used Google has no password to confirm with. */
async function hasPassword(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  const emails = await ctx.runQuery(components.authEmail.verifiedEmails.getEmails, { userId })
  return emails.length > 0
}

export const confirmsWithPassword = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => await hasPassword(ctx, (await requireMember(ctx)).userId),
})

/** What you paid for and would lose with your account. */
export const paidFor = query({
  args: {},
  returns: v.object({
    premiumEndsAt: v.union(v.number(), v.null()),
    tickets: v.array(
      v.object({ id: v.id("outings"), title: v.string(), startsAt: v.number(), paidKobo: v.number() })
    ),
  }),
  handler: async (ctx) => {
    const { userId } = await requireMember(ctx)
    return {
      premiumEndsAt: await premiumUntil(ctx, userId),
      tickets: (await unusedTickets(ctx, userId)).map(({ outing, amountKobo }) => ({
        id: outing._id,
        title: outing.title,
        startsAt: outing.startsAt,
        paidKobo: amountKobo,
      })),
    }
  },
})

/**
 * Deletes your account for good. The profile, photos, sign-in and sessions go
 * right away. Messages, likes and memberships follow in the background, and
 * nobody can see them meanwhile, because every screen needs the profile.
 *
 * A wrong password is returned, not thrown, so that the attempt still counts.
 */
export const remove = mutation({
  args: { confirmation: v.string() },
  returns: v.union(v.literal("deleted"), v.literal("wrong"), v.literal("too_many")),
  handler: async (ctx, { confirmation }) => {
    const me = await requireMember(ctx)
    const { userId } = me
    if (await hasPassword(ctx, userId)) {
      const checked = await ctx.runMutation(components.authPassword.public.verifyPassword, {
        userId,
        password: confirmation,
      })
      if (!checked.success) return checked.userError.error === "RATE_LIMITED" ? "too_many" : "wrong"
    } else if (confirmation.trim().toUpperCase() !== DELETE_WORD) {
      return "wrong"
    }

    for (const photoId of allPhotoIds(me)) await deletePhoto(ctx, photoId)
    await ctx.db.delete("profiles", me._id)
    const team = await ctx.db
      .query("team")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique()
    if (team !== null) await ctx.db.delete("team", team._id)

    const devices = await ctx.db
      .query("pushDevices")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
    for (const { _id } of devices) await ctx.db.delete("pushDevices", _id)

    await forgetOnline(ctx, userId)

    // Without these the password that is left belongs to nobody and opens nothing.
    // The library has no way to delete it.
    await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, { userId })
    await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId })
    const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId })
    await ctx.runMutation(components.auth.public.revokeSessions, {
      sessionIds: sessions.map(({ sessionId }) => sessionId),
    })
    await ctx.db.delete("users", userId)
    await ctx.scheduler.runAfter(0, internal.accounts.eraseRest, { userId })
    return "deleted"
  },
})

/** Clears what a deleted person left behind, a batch at a time, until nothing is left. */
export const eraseRest = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const rows = [
      ...(await ctx.db
        .query("choices")
        .withIndex("by_from_and_to", (q) => q.eq("fromId", userId))
        .take(BATCH)),
      ...(await ctx.db
        .query("choices")
        .withIndex("by_to_and_choice", (q) => q.eq("toId", userId))
        .take(BATCH)),
      ...(await ctx.db
        .query("blocks")
        .withIndex("by_blocker_and_blocked", (q) => q.eq("blockerId", userId))
        .take(BATCH)),
      ...(await ctx.db
        .query("blocks")
        .withIndex("by_blocked", (q) => q.eq("blockedId", userId))
        .take(BATCH)),
      ...(await ctx.db
        .query("helpRequests")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .take(BATCH)),
      ...(await ctx.db
        .query("news")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .take(BATCH)),
      ...(await ctx.db
        .query("news")
        .withIndex("by_about", (q) => q.eq("aboutId", userId))
        .take(BATCH)),
    ]
    for (const row of rows) await ctx.db.delete(row._id)

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(BATCH)
    for (const message of messages) {
      await eraseMessage(ctx, message)
      const room = await ctx.db.get("rooms", message.roomId)
      if (room?.lastMessage?.messageId === message._id) {
        await ctx.db.patch("rooms", room._id, { lastMessage: undefined })
      }
    }

    const membership = await ctx.db
      .query("roomMembers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first()
    if (membership !== null) await leaveRoom(ctx, membership)

    if (rows.length > 0 || messages.length > 0 || membership !== null) {
      await ctx.scheduler.runAfter(0, internal.accounts.eraseRest, { userId })
    }
    return null
  },
})

/**
 * A community carries on without them, and so does a hangout they didn't host. A
 * one-to-one chat goes, both sides of it.
 */
async function leaveRoom(ctx: MutationCtx, membership: Doc<"roomMembers">) {
  const { roomId } = membership
  const room = await ctx.db.get("rooms", roomId)
  if (room?.kind === "direct") {
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_room", (q) => q.eq("roomId", roomId))
      .take(BATCH)
    for (const message of messages) await eraseMessage(ctx, message)
    if (messages.length === BATCH) return // The next run carries on here.
    for (const { _id } of await answersIn(ctx, roomId)) await ctx.db.delete("gameAnswers", _id)
    const pair = await ctx.db
      .query("roomMembers")
      .withIndex("by_room_and_user", (q) => q.eq("roomId", roomId))
      .take(2)
    for (const { _id } of pair) await ctx.db.delete("roomMembers", _id)
    await ctx.db.delete("rooms", roomId)
    return
  }
  const outing = room?.kind === "hangout" ? await findOutingOf(ctx, roomId) : null
  if (outing !== null) return await dropOut(ctx, outing, membership)
  await ctx.db.delete("roomMembers", membership._id)
  if (room?.kind === "community") await ctx.db.patch("rooms", roomId, { memberCount: room.memberCount - 1 })
}
