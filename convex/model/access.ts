import { getAuthUserId } from "@convex-dev/auth/server"
import { ConvexError } from "convex/values"
import { ACCOUNT_CLOSED, SIGNED_OUT } from "../../lib/account"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"

/** Stops the request with a message that is safe to show on screen. */
export function fail(message: string): never {
  throw new ConvexError(message)
}

export async function requireUserId(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx)
  const user = userId === null ? null : await ctx.db.get("users", userId)
  if (user === null) fail(SIGNED_OUT)
  return user._id
}

export async function findProfile(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">
): Promise<Doc<"profiles"> | null> {
  return await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique()
}

/** Someone who is signed in, has finished their profile and may use Bondii. */
export async function requireMember(ctx: QueryCtx | MutationCtx): Promise<Doc<"profiles">> {
  const profile = await findProfile(ctx, await requireUserId(ctx))
  if (profile === null) fail("Finish your profile to continue")
  if (profile.closed) fail(ACCOUNT_CLOSED)
  return profile
}

/** For meeting someone new. Nobody does that while they are taking a break. */
export function requireNotPaused(me: Doc<"profiles">) {
  if (me.pausedAt !== undefined) fail("Your account is paused. Come back first, from Home")
}

/** Added from the command line only, so nobody can put themselves on the team. */
export async function isTeam(ctx: QueryCtx | MutationCtx, profile: Doc<"profiles">) {
  if (profile.closed) return false
  const row = await ctx.db
    .query("team")
    .withIndex("by_user", (q) => q.eq("userId", profile.userId))
    .unique()
  return row !== null
}

/** Someone who runs Bondii. Everything on the team page goes through here. */
export async function requireTeam(ctx: QueryCtx | MutationCtx): Promise<Doc<"profiles">> {
  const profile = await requireMember(ctx)
  if (!(await isTeam(ctx, profile))) fail("Only the Bondii team can do this")
  return profile
}
