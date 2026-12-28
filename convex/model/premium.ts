import type { Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"

/** When someone's Premium runs out, or null when they don't have it. */
export async function premiumUntil(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  const last = await ctx.db
    .query("premium")
    .withIndex("by_user_and_end", (q) => q.eq("userId", userId))
    .order("desc")
    .first()
  return last !== null && last.endsAt > Date.now() ? last.endsAt : null
}
