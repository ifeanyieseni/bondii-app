import { v } from "convex/values"
import type { Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { fail, findProfile, requireUserId } from "./model/access"
import { limitTo } from "./model/limits"
import { notify } from "./model/notify"
import { HELP_TOPICS, MAX_HELP_LENGTH, MAX_HELP_WAITING } from "../lib/help"

const MOST_SHOWN = 20

/**
 * Someone with a profile. Unlike everywhere else, a closed account may come in, so that
 * its owner can say it was a mistake.
 */
async function requireAnyMember(ctx: QueryCtx) {
  const profile = await findProfile(ctx, await requireUserId(ctx))
  if (profile === null) fail("Finish your profile to continue")
  return profile
}

const latestOf = (ctx: QueryCtx, userId: Id<"users">) =>
  ctx.db
    .query("helpRequests")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .order("desc")
    .take(MOST_SHOWN)

/** What you asked the team, and their answers, latest first. */
export const mine = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("helpRequests"),
      body: v.string(),
      sentAt: v.number(),
      isAnswered: v.boolean(),
      reply: v.union(v.string(), v.null()),
    })
  ),
  handler: async (ctx) => {
    const me = await requireAnyMember(ctx)
    return (await latestOf(ctx, me.userId)).map((request) => ({
      _id: request._id,
      body: request.body,
      sentAt: request._creationTime,
      isAnswered: request.status === "answered",
      reply: request.reply ?? null,
    }))
  },
})

/** How many replies you haven't read. */
export const unread = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const me = await requireAnyMember(ctx)
    return (await latestOf(ctx, me.userId)).filter((request) => request.isUnread).length
  },
})

export const markRead = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const me = await requireAnyMember(ctx)
    for (const request of await latestOf(ctx, me.userId)) {
      if (request.isUnread) await ctx.db.patch("helpRequests", request._id, { isUnread: false })
    }
    return null
  },
})

/** Sends a question to the team. Nothing in it is blocked, because it may quote what someone said. */
export const ask = mutation({
  args: { topic: v.union(...HELP_TOPICS.map(({ id }) => v.literal(id))), body: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const me = await requireAnyMember(ctx)
    const body = args.body.trim()
    if (!body) fail("Tell us what you need help with")
    if (body.length > MAX_HELP_LENGTH) fail(`Keep your message under ${MAX_HELP_LENGTH} characters`)
    const waiting = (await latestOf(ctx, me.userId)).filter(({ status }) => status === "open")
    if (waiting.length >= MAX_HELP_WAITING) {
      fail(`You have ${MAX_HELP_WAITING} messages waiting. We'll answer those first`)
    }
    await limitTo(ctx, "askHelp", me.userId)
    await ctx.db.insert("helpRequests", {
      userId: me.userId,
      topic: args.topic,
      body,
      status: "open",
      isUnread: false,
    })
    await notify(ctx, { kind: "help" })
    return null
  },
})
