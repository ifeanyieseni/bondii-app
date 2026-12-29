import { v, type Infer } from "convex/values"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import { env, type MutationCtx, type QueryCtx } from "../_generated/server"

/** What a notification is about. Who gets it is worked out just before sending. */
export const notifyAbout = v.union(
  v.object({
    kind: v.literal("message"),
    messageId: v.id("messages"),
    number: v.number(), // The room's messageCount once this one was in it
  }),
  v.object({ kind: v.literal("photo") }), // For the team
  v.object({ kind: v.literal("report") }), // For the team
  v.object({ kind: v.literal("outing") }), // For the team
  v.object({ kind: v.literal("help") }), // For the team
  v.object({ kind: v.literal("helpReply"), requestId: v.id("helpRequests") }), // For whoever asked
  v.object({
    kind: v.literal("outingNews"),
    outingId: v.id("outings"),
    // The first two are for the host, the rest for everyone going.
    news: v.union(
      v.literal("approved"),
      v.literal("declined"),
      v.literal("cancelled"),
      v.literal("soon")
    ),
    exceptId: v.optional(v.id("users")), // Whoever did it
    leftIds: v.optional(v.array(v.id("users"))), // People who left, but get their money back
  }),
  v.object({
    kind: v.literal("outingJoined"), // For the host
    outingId: v.id("outings"),
    userId: v.id("users"),
  }),
  v.object({ kind: v.literal("like"), newsId: v.id("news") }), // For whoever is liked
  v.object({ kind: v.literal("test"), deviceId: v.id("pushDevices") })
)

/** Both keys are needed. Without them, the app doesn't offer notifications. */
export const canNotify = () => !!env.VAPID_PUBLIC_KEY && !!env.VAPID_PRIVATE_KEY

/**
 * Long enough for a page that is open on screen to mark it as read. A like someone
 * takes back at once is never sent either.
 */
const READ_DELAY = 3000

export async function notify(
  ctx: MutationCtx,
  about: Infer<typeof notifyAbout>
) {
  if (!canNotify()) return
  const delay = about.kind === "message" || about.kind === "like" ? READ_DELAY : 0
  await ctx.scheduler.runAfter(delay, internal.push.deliver, { about })
}

/**
 * Someone's devices that are still signed in. The rest were signed out, so
 * they must not show anything more.
 */
export async function devicesOf(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  const devices = await ctx.db
    .query("pushDevices")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect() // At most MOST_DEVICES. See notifications.ts
  const live: Doc<"pushDevices">[] = []
  const signedOut: Id<"pushDevices">[] = []
  if (devices.length === 0) return { live, signedOut }
  const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId })
  const open = new Set(sessions.map(({ sessionId }) => sessionId))
  for (const device of devices) {
    if (open.has(device.sessionId)) live.push(device)
    else signedOut.push(device._id)
  }
  return { live, signedOut }
}
