import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { findProfile } from "./access"
import { findPhoto } from "./photos"

/** Photos of a closed account leave the queue, but are kept in case it was a mistake. */
async function markWaitingPhotos(
  ctx: MutationCtx,
  profile: Doc<"profiles">,
  status: "pending" | "held"
) {
  for (const storageId of profile.pendingPhotoIds ?? []) {
    const photo = await findPhoto(ctx, storageId)
    if (photo !== null) await ctx.db.patch("photoOwners", photo._id, { status })
  }
}

/** Shuts someone out at once. Their profile and messages disappear for everyone. */
export async function closeAccount(ctx: MutationCtx, userId: Id<"users">, reason: string) {
  const profile = await findProfile(ctx, userId)
  if (profile === null) throw new Error("That person has no profile")
  await ctx.db.patch("profiles", profile._id, { closed: { at: Date.now(), reason } })
  await markWaitingPhotos(ctx, profile, "held")
}

/** For an account closed by mistake. */
export async function reopenAccount(ctx: MutationCtx, userId: Id<"users">) {
  const profile = await findProfile(ctx, userId)
  if (profile === null) throw new Error("That person has no profile")
  await ctx.db.patch("profiles", profile._id, { closed: undefined })
  await markWaitingPhotos(ctx, profile, "pending")
}
