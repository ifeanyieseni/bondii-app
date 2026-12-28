import { Presence } from "@convex-dev/presence"
import { components } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { likeEachOther } from "./people"

/** Each sign-in is a "room" of its own here, so leaving on a phone doesn't sign off a laptop. */
export const presence = new Presence<string, Id<"users">>(components.presence)

/** Whether this person may be shown as online at all. */
export const showsOnline = (profile: Doc<"profiles">) =>
  !profile.hidesOnline && profile.pausedAt === undefined

/** Only ever true for two people who like each other, and never for someone who hides it. */
export async function isOnlineFor(
  ctx: QueryCtx,
  viewerId: Id<"users">,
  person: Doc<"profiles"> | null
) {
  if (person === null || !showsOnline(person)) return false
  if ((await presence.listUser(ctx, person.userId, true, 1)).length === 0) return false
  return await likeEachOther(ctx, viewerId, person.userId)
}

/** Clears every trace of when someone was here. */
export async function forgetOnline(ctx: MutationCtx, userId: Id<"users">) {
  for (const { roomId } of await presence.listUser(ctx, userId)) await presence.removeRoom(ctx, roomId)
}
