import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { findVisible } from "./people"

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

/**
 * A room this person belongs to, or null. Everything about a chat goes through
 * here first. A chat with someone blocked or closed counts as gone.
 */
export async function findMyRoom(ctx: Ctx, viewerId: Id<"users">, roomId: Id<"rooms">) {
  const membership = await findMembership(ctx, roomId, viewerId)
  const room = membership === null ? null : await ctx.db.get("rooms", roomId)
  if (membership === null || room === null) return null
  if (room.kind === "community") return { room, membership, other: null }

  const pair = await ctx.db
    .query("roomMembers")
    .withIndex("by_room_and_user", (q) => q.eq("roomId", roomId))
    .take(2)
  const otherId = pair.find((member) => member.userId !== viewerId)?.userId
  const other = otherId ? await findVisible(ctx, viewerId, otherId) : null
  return other === null ? null : { room, membership, other }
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
