import { v, type Infer } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { outingStatus } from "../schema"
import { firstName } from "../../lib/people"
import { MAX_ACTIVE, stockPicture } from "../../lib/outing-rules"
import { cancelUntil } from "../../lib/ticket-rules"
import { fail, findProfile, isTeam, requireNotPaused } from "./access"
import { limitTo } from "./limits"
import { addNews, tellGoing } from "./news"
import { notify } from "./notify"
import { findPayment, refundEveryone, refundOnLeaving } from "./payments"
import { findVisible } from "./people"
import { deletePhoto, mainPhotoUrl } from "./photos"
import { findMembership, findOutingOf } from "./rooms"

type Ctx = QueryCtx | MutationCtx
type Outing = Doc<"outings">
type Membership = Doc<"roomMembers">

const HOUR = 60 * 60 * 1000
const MOST_ROOMS = 200

export const outingView = v.object({
  _id: v.id("outings"),
  title: v.string(),
  description: v.string(),
  category: v.string(),
  startsAt: v.number(),
  endsAt: v.number(),
  area: v.string(),
  region: v.string(),
  priceKobo: v.number(),
  spotsTotal: v.number(),
  spotsLeft: v.number(),
  imageUrl: v.union(v.string(), v.null()),
  status: outingStatus,
  host: v.object({
    userId: v.union(v.id("users"), v.null()), // Null for the Bondii team, and once they have left
    name: v.string(),
    photoUrl: v.union(v.string(), v.null()),
  }),
  isHost: v.boolean(),
  isGoing: v.boolean(),
})

async function hostOf(ctx: Ctx, outing: Outing, viewerId: Id<"users">) {
  if (outing.hostId === undefined) return { userId: null, name: "Bondii team", photoUrl: null }
  const profile = await findVisible(ctx, viewerId, outing.hostId)
  if (profile === null) return { userId: null, name: "Former member", photoUrl: null }
  return {
    userId: profile.userId,
    name: firstName(profile.fullName),
    photoUrl: await mainPhotoUrl(ctx, profile),
  }
}

/** What a list may show. The meeting point is left out on purpose. */
export async function toView(
  ctx: Ctx,
  outing: Outing,
  viewerId: Id<"users">,
  isGoing: boolean
): Promise<Infer<typeof outingView>> {
  return {
    _id: outing._id,
    title: outing.title,
    description: outing.description,
    category: outing.category,
    startsAt: outing.startsAt,
    endsAt: outing.endsAt,
    area: outing.area,
    region: outing.region,
    priceKobo: outing.priceKobo,
    spotsTotal: outing.spotsTotal,
    spotsLeft: Math.max(0, outing.spotsTotal - outing.spotsTaken),
    imageUrl: outing.imageUrl ?? null,
    status: outing.status,
    host: await hostOf(ctx, outing, viewerId),
    isHost: outing.hostId === viewerId,
    isGoing,
  }
}

/** A paid one the team can call off although it started, such as when the place was shut. */
export const canStillRefund = ({ status, priceKobo, endsAt }: Outing) =>
  status === "past" && priceKobo > 0 && Date.now() < cancelUntil(endsAt)

/**
 * A hangout this person may see, or null. Before it is approved, and once it has started or been
 * cancelled, that is only the people going. The host is one of them. Someone who paid and left
 * can still see that it is cancelled, and the team can open what it can still call off.
 */
export async function findMyOuting(ctx: Ctx, me: Doc<"profiles">, id: Id<"outings">) {
  const outing = await ctx.db.get("outings", id)
  if (outing === null) return null
  const membership = await findMembership(ctx, outing.roomId, me.userId)
  const maySee =
    membership !== null ||
    (await isOpenTo(ctx, me.userId, outing)) ||
    (outing.status === "cancelled" && (await findPayment(ctx, id, me.userId)) !== null) ||
    (canStillRefund(outing) && (await isTeam(ctx, me)))
  return maySee ? { outing, membership } : null
}

/** Others should know who they are meeting. */
export function requirePhoto(me: Doc<"profiles">) {
  if (me.photoIds.length === 0) {
    fail("You need an approved photo first, so people can see who is coming. We check new photos soon")
  }
}

/** A hangout with a place for this person, or null when they are going already. */
export async function findOpening(ctx: MutationCtx, me: Doc<"profiles">, id: Id<"outings">) {
  const mine = await findMyOuting(ctx, me, id)
  if (mine?.membership) return null
  if (mine === null || mine.outing.status === "cancelled") fail("This hangout isn't available")
  const { outing } = mine
  if (outing.startsAt <= Date.now()) fail("This hangout has started")
  requireNotPaused(me)
  requirePhoto(me)
  if (outing.spotsTaken >= outing.spotsTotal) fail("This hangout is full")
  await limitTo(ctx, "joinOuting", me.userId)
  return outing
}

export async function addGuest(ctx: MutationCtx, outing: Outing, userId: Id<"users">) {
  const { _id: outingId, roomId } = outing
  const room = await ctx.db.get("rooms", roomId)
  await ctx.db.insert("roomMembers", { roomId, userId, readCount: room?.messageCount ?? 0 })
  await ctx.db.patch("outings", outingId, { spotsTaken: outing.spotsTaken + 1 })
  if (outing.hostId) await addNews(ctx, { userId: outing.hostId, kind: "joined", aboutId: userId, outingId })
  await notify(ctx, { kind: "outingJoined", outingId, userId })
}

/** On the list for everyone, apart from people the host blocked and the other way round. */
export async function isOpenTo(ctx: Ctx, viewerId: Id<"users">, outing: Outing) {
  if (outing.status !== "upcoming") return false
  return outing.hostId === undefined || (await findVisible(ctx, viewerId, outing.hostId)) !== null
}

/** The hangouts someone has waiting or coming up. */
export const outingsBy = (ctx: Ctx, hostId: Id<"users">, status: "pending" | "upcoming") =>
  ctx.db
    .query("outings")
    .withIndex("by_host_and_status", (q) => q.eq("hostId", hostId).eq("status", status))
    .take(MAX_ACTIVE) // Nobody can have more. See propose in outings.ts

/** Every hangout someone hosts or joined, with their place in it. */
export async function outingsOf(ctx: Ctx, userId: Id<"users">) {
  const memberships = await ctx.db
    .query("roomMembers")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .order("desc")
    .take(MOST_ROOMS)
  const found = await Promise.all(
    memberships.map(async (membership) => {
      const room = await ctx.db.get("rooms", membership.roomId)
      const outing = room?.kind === "hangout" ? await findOutingOf(ctx, room._id) : null
      return outing && { outing, membership }
    })
  )
  return found.filter((item) => item !== null)
}

export async function scheduleClose(ctx: MutationCtx, id: Id<"outings">, startsAt: number) {
  await ctx.scheduler.runAt(startsAt, internal.outings.close, { id })
}

/**
 * Reminds everyone 3 hours before, or the evening before a morning one, so nobody is
 * woken up. Nothing when it is already that close.
 */
export async function scheduleReminder(ctx: MutationCtx, outing: Outing) {
  const lagosHour = new Date(outing.startsAt + HOUR).getUTCHours()
  const wait = outing.startsAt - (lagosHour < 10 ? 12 : 3) * HOUR - Date.now()
  if (wait > 0) await ctx.scheduler.runAfter(wait, internal.news.remind, { id: outing._id })
}

/** Frees someone's place, and gives their money back if it is early enough. */
export async function leaveOuting(ctx: MutationCtx, outing: Outing, membership: Membership) {
  await refundOnLeaving(ctx, outing, membership.userId)
  await ctx.db.delete("roomMembers", membership._id)
  await ctx.db.patch("outings", outing._id, { spotsTaken: outing.spotsTaken - 1 })
}

/** Calls off a hangout people may have joined, refunds them and tells them. Their chat stays open. */
export async function cancelOuting(ctx: MutationCtx, outing: Outing, byId: Id<"users">) {
  const outingId = outing._id
  await ctx.db.patch("outings", outingId, { status: "cancelled" })
  await tellGoing(ctx, outing, "cancelled", byId)

  // Some left too late for a refund, and get it now. They aren't in the group any more.
  const leftIds: Id<"users">[] = []
  for (const userId of outing.priceKobo > 0 ? await refundEveryone(ctx, outingId) : []) {
    const profile = await findProfile(ctx, userId)
    const isGoing = (await findMembership(ctx, outing.roomId, userId)) !== null
    if (isGoing || profile === null || profile.closed) continue
    await addNews(ctx, { userId, kind: "cancelled", outingId })
    leftIds.push(userId)
  }
  await notify(ctx, { kind: "outingNews", outingId, news: "cancelled", exceptId: byId, leftIds })
}

/** Removes a hangout nobody but its host has seen. */
export async function eraseOuting(ctx: MutationCtx, outing: Outing, membership: Membership) {
  await ctx.db.delete("roomMembers", membership._id)
  await ctx.db.delete("rooms", outing.roomId)
  await ctx.db.delete("outings", outing._id)
  if (outing.photoId) await deletePhoto(ctx, outing.photoId)
}

/** Takes someone out for good. One they host can't go ahead without them. */
export async function dropOut(ctx: MutationCtx, outing: Outing, membership: Membership) {
  const { userId } = membership
  if (outing.hostId === userId) {
    if (outing.status === "pending" || outing.status === "declined") {
      return await eraseOuting(ctx, outing, membership)
    }
    if (outing.status === "upcoming") await cancelOuting(ctx, outing, userId)
    if (outing.photoId) {
      // Their picture leaves with them.
      await ctx.db.patch("outings", outing._id, {
        photoId: undefined,
        imageUrl: stockPicture(outing.category),
      })
      await deletePhoto(ctx, outing.photoId)
    }
  }
  await leaveOuting(ctx, outing, membership)
}

/** For a closed account. Hangouts that already happened stay as they were. */
export async function leaveAllOutings(ctx: MutationCtx, userId: Id<"users">) {
  for (const { outing, membership } of await outingsOf(ctx, userId)) {
    if (outing.status !== "past" && outing.status !== "cancelled") {
      await dropOut(ctx, outing, membership)
    }
  }
}

/** After a block, neither of them stays in a hangout the other one hosts. */
export async function partOutings(ctx: MutationCtx, one: Id<"users">, two: Id<"users">) {
  for (const [hostId, guestId] of [[one, two], [two, one]]) {
    for (const outing of await outingsBy(ctx, hostId, "upcoming")) {
      const membership = await findMembership(ctx, outing.roomId, guestId)
      if (membership !== null) await leaveOuting(ctx, outing, membership)
    }
  }
}

/** The people going, as far as their accounts are still open. */
export async function goingTo(ctx: Ctx, outing: Outing, most: number) {
  const members = await ctx.db
    .query("roomMembers")
    .withIndex("by_room_and_user", (q) => q.eq("roomId", outing.roomId))
    .take(most)
  const profiles = await Promise.all(members.map(({ userId }) => findProfile(ctx, userId)))
  return profiles.filter((profile) => profile !== null).filter((profile) => !profile.closed)
}
