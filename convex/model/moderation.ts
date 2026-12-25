import type { Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { findProfile } from "./access"

/** Shuts someone out at once. Their profile and messages disappear for everyone. */
export async function closeAccount(ctx: MutationCtx, userId: Id<"users">, reason: string) {
  const profile = await findProfile(ctx, userId)
  if (profile === null) throw new Error("That person has no profile")
  await ctx.db.patch("profiles", profile._id, { closed: { at: Date.now(), reason } })
}
