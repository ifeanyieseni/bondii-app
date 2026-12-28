import { v, type Infer } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { ageOn, firstName } from "../../lib/people"
import { findProfile } from "./access"
import { mainPhotoUrl } from "./photos"

type Ctx = QueryCtx | MutationCtx

/** All that other members may see in a list. No phone, birthday or surname. */
export const personCard = v.object({
  userId: v.id("users"),
  name: v.string(),
  age: v.number(),
  area: v.string(),
  photoUrl: v.union(v.string(), v.null()),
  interests: v.array(v.string()),
})

export async function toCard(ctx: Ctx, profile: Doc<"profiles">): Promise<Infer<typeof personCard>> {
  return {
    userId: profile.userId,
    name: firstName(profile.fullName),
    age: ageOn(profile.birthDate, Date.now()),
    area: `${profile.region}, ${profile.country}`,
    photoUrl: await mainPhotoUrl(ctx, profile),
    interests: profile.interests,
  }
}

export async function hasBlocked(ctx: Ctx, blockerId: Id<"users">, blockedId: Id<"users">) {
  const block = await ctx.db
    .query("blocks")
    .withIndex("by_blocker_and_blocked", (q) =>
      q.eq("blockerId", blockerId).eq("blockedId", blockedId)
    )
    .unique()
  return block !== null
}

/** Someone's profile, unless either of the two blocked the other or it is closed. */
export async function findVisible(ctx: Ctx, viewerId: Id<"users">, userId: Id<"users">) {
  const profile = await findProfile(ctx, userId)
  if (profile === null || profile.closed) return null
  if (userId === viewerId) return profile
  if (await hasBlocked(ctx, viewerId, userId)) return null
  if (await hasBlocked(ctx, userId, viewerId)) return null
  return profile
}

/**
 * Someone's profile, for places where people find each other. Someone who is taking a break
 * only shows up for people they already chat with.
 */
export async function findOpen(ctx: Ctx, viewerId: Id<"users">, userId: Id<"users">) {
  const profile = await findVisible(ctx, viewerId, userId)
  if (profile?.pausedAt === undefined || userId === viewerId) return profile
  return (await likeEachOther(ctx, viewerId, userId)) ? profile : null
}

export async function findChoice(ctx: Ctx, fromId: Id<"users">, toId: Id<"users">) {
  return await ctx.db
    .query("choices")
    .withIndex("by_from_and_to", (q) => q.eq("fromId", fromId).eq("toId", toId))
    .unique()
}

export async function likeEachOther(ctx: Ctx, one: Id<"users">, two: Id<"users">) {
  const answers = [await findChoice(ctx, one, two), await findChoice(ctx, two, one)]
  return answers.every((answer) => answer?.choice === "like")
}
