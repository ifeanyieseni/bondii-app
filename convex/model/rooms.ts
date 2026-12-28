import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { firstName } from "../../lib/people"
import { fail } from "./access"
import { findVisible, likeEachOther } from "./people"

type Ctx = QueryCtx | MutationCtx
export type Community = Extract<Doc<"rooms">, { kind: "community" }>

export const pairKeyOf = (one: Id<"users">, two: Id<"users">) => [one, two].sort().join(":")

export async function findDirectRoom(ctx: Ctx, one: Id<"users">, two: Id<"users">) {
  return await ctx.db
    .query("rooms")
    .withIndex("by_pair_key", (q) => q.eq("pairKey", pairKeyOf(one, two)))
    .unique()
}

export async function findMembership(ctx: Ctx, roomId: Id<"rooms">, userId: Id<"users">) {
  return await ctx.db
    .query("roomMembers")
    .withIndex("by_room_and_user", (q) => q.eq("roomId", roomId).eq("userId", userId))
    .unique()
}

/** The hangout a group chat is for. */
export async function findOutingOf(ctx: Ctx, roomId: Id<"rooms">) {
  return await ctx.db
    .query("outings")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique()
}

/**
 * A room this person belongs to, or null. Everything about a chat goes through
 * here first. A chat with someone blocked or closed counts as gone, and one for a
 * hangout opens when the team approves it.
 */
export async function findMyRoom(ctx: Ctx, viewerId: Id<"users">, roomId: Id<"rooms">) {
  const membership = await findMembership(ctx, roomId, viewerId)
  const room = membership === null ? null : await ctx.db.get("rooms", roomId)
  if (membership === null || room === null) return null
  const mine = { room, membership, other: null, outingId: null }
  if (room.kind === "community") return { ...mine, name: room.name, memberCount: room.memberCount }
  if (room.kind === "hangout") {
    const outing = await findOutingOf(ctx, roomId)
    if (outing === null || outing.status === "pending" || outing.status === "declined") return null
    return { ...mine, outingId: outing._id, name: outing.title, memberCount: outing.spotsTaken }
  }

  const pair = await ctx.db
    .query("roomMembers")
    .withIndex("by_room_and_user", (q) => q.eq("roomId", roomId))
    .take(2)
  const otherId = pair.find((member) => member.userId !== viewerId)?.userId
  const other = otherId ? await findVisible(ctx, viewerId, otherId) : null
  if (other === null) return null
  return { ...mine, other, name: firstName(other.fullName), memberCount: null }
}

/** A chat this person may write in. One-to-one, that takes two people who like each other. */
export async function requireChat(ctx: Ctx, viewerId: Id<"users">, roomId: Id<"rooms">) {
  const mine = await findMyRoom(ctx, viewerId, roomId)
  if (mine === null) fail("This chat isn't available")
  if (mine.other !== null && !(await likeEachOther(ctx, viewerId, mine.other.userId))) {
    fail("You can chat again when you both like each other")
  }
  return mine
}

/** The one chat between two people, made the first time they like each other. */
export async function openDirectRoom(ctx: MutationCtx, one: Id<"users">, two: Id<"users">) {
  const existing = await findDirectRoom(ctx, one, two)
  if (existing !== null) return existing._id
  const roomId = await ctx.db.insert("rooms", {
    kind: "direct",
    pairKey: pairKeyOf(one, two),
    messageCount: 0,
  })
  for (const userId of [one, two]) {
    await ctx.db.insert("roomMembers", { roomId, userId, readCount: 0 })
  }
  return roomId
}
