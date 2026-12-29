import { paginationOptsValidator, paginationResultValidator } from "convex/server"
import { v, type Infer } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server"
import { requireMember } from "./model/access"
import { tellGoing } from "./model/news"
import { notify } from "./model/notify"
import { findMyOuting } from "./model/outings"
import { findChoice, findOpen, findVisible } from "./model/people"
import { mainPhotoUrl } from "./model/photos"
import { findDirectRoom, findMembership } from "./model/rooms"
import { newsKind } from "./schema"
import { firstName } from "../lib/people"

/** The menu stops counting here. */
const MOST_COUNTED = 20
const MOST_AT_ONCE = 200

const newsItem = v.object({
  _id: v.id("news"),
  at: v.number(),
  isUnread: v.boolean(),
  kind: newsKind,
  person: v.union(
    v.null(),
    v.object({ userId: v.id("users"), name: v.string(), photoUrl: v.union(v.string(), v.null()) })
  ),
  roomId: v.union(v.id("rooms"), v.null()), // Your chat, when you both like each other
  outing: v.union(
    v.null(),
    v.object({
      _id: v.id("outings"),
      title: v.string(),
      startsAt: v.number(),
      note: v.union(v.string(), v.null()), // Why the team turned it down
      isPaid: v.boolean(),
    })
  ),
})
type NewsItem = Infer<typeof newsItem>

async function toPerson(ctx: QueryCtx, profile: Doc<"profiles">) {
  return {
    userId: profile.userId,
    name: firstName(profile.fullName),
    photoUrl: await mainPhotoUrl(ctx, profile),
  }
}

/** Whether news about a hangout still holds, now that it has moved on. */
const HOLDS: Record<Exclude<NewsItem["kind"], "like">, (status: Doc<"outings">["status"]) => boolean> = {
  joined: () => true,
  approved: (status) => status !== "pending" && status !== "declined",
  declined: (status) => status === "declined",
  cancelled: (status) => status === "cancelled",
  soon: (status) => status === "upcoming" || status === "past",
}

/** One piece of news as it stands today, or null when it isn't true or yours to see any more. */
async function toItem(
  ctx: QueryCtx,
  myId: Id<"users">,
  { _id, _creationTime: at, isUnread, kind, aboutId, outingId }: Doc<"news">
): Promise<NewsItem | null> {
  const item = { _id, at, isUnread, kind, person: null, roomId: null, outing: null }

  if (kind === "like") {
    if (aboutId === undefined || (await findChoice(ctx, aboutId, myId))?.choice !== "like") return null
    const answer = (await findChoice(ctx, myId, aboutId))?.choice
    const profile = answer === "pass" ? null : await findOpen(ctx, myId, aboutId)
    if (profile === null) return null
    const room = answer === "like" ? await findDirectRoom(ctx, myId, aboutId) : null
    return { ...item, person: await toPerson(ctx, profile), roomId: room?._id ?? null }
  }

  const mine = outingId ? await findMyOuting(ctx, myId, outingId) : null
  if (!mine?.membership || !HOLDS[kind](mine.outing.status)) return null
  const { outing } = mine
  let person: NewsItem["person"] = null
  if (kind === "joined") {
    const guest = aboutId ? await findVisible(ctx, myId, aboutId) : null
    if (guest === null || !(await findMembership(ctx, outing.roomId, guest.userId))) return null
    person = await toPerson(ctx, guest)
  }
  return {
    ...item,
    person,
    outing: {
      _id: outing._id,
      title: outing.title,
      startsAt: outing.startsAt,
      note: outing.note ?? null,
      isPaid: outing.priceKobo > 0,
    },
  }
}

/** What happened to you, latest first. A page can come back short, because some of it is over. */
export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(newsItem),
  handler: async (ctx, { paginationOpts }) => {
    const { userId } = await requireMember(ctx)
    const result = await ctx.db
      .query("news")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .paginate(paginationOpts)
    const items = await Promise.all(result.page.map((news) => toItem(ctx, userId, news)))
    return { ...result, page: items.filter((item) => item !== null) }
  },
})

const unreadOf = (ctx: QueryCtx, userId: Id<"users">) =>
  ctx.db
    .query("news")
    .withIndex("by_user_and_unread", (q) => q.eq("userId", userId).eq("isUnread", true))
    .order("desc")

/** How much you haven't seen. Stops counting at 20. */
export const unread = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const { userId } = await requireMember(ctx)
    const rows = await unreadOf(ctx, userId).take(MOST_COUNTED)
    const items = await Promise.all(rows.map((news) => toItem(ctx, userId, news)))
    return items.filter((item) => item !== null).length
  },
})

export const markRead = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const { userId } = await requireMember(ctx)
    for (const { _id } of await unreadOf(ctx, userId).take(MOST_AT_ONCE)) {
      await ctx.db.patch("news", _id, { isUnread: false })
    }
    return null
  },
})

/** Runs a few hours before a hangout. See scheduleReminder. */
export const remind = internalMutation({
  args: { id: v.id("outings") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const outing = await ctx.db.get("outings", id)
    if (outing?.status !== "upcoming") return null
    await tellGoing(ctx, outing, "soon")
    await notify(ctx, { kind: "outingNews", outingId: id, news: "soon" })
    return null
  },
})
