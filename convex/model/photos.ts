import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { getPhotoError } from "../../lib/read-photo"
import { fail } from "./access"
import { notify } from "./notify"

type Ctx = QueryCtx | MutationCtx

/** The photo other members see first, or null until the team approves one. */
export async function mainPhotoUrl(ctx: Ctx, profile: Doc<"profiles">) {
  const photoId = profile.photoIds[0]
  return photoId ? await ctx.storage.getUrl(photoId) : null
}

export async function findPhoto(ctx: Ctx, storageId: Id<"_storage">) {
  return await ctx.db
    .query("photoOwners")
    .withIndex("by_storage", (q) => q.eq("storageId", storageId))
    .unique()
}

/** Refuses anything that isn't a fresh photo, such as one that belongs to someone else. */
async function checkFreshPhoto(ctx: Ctx, storageId: Id<"_storage">) {
  const file = await ctx.db.system.get("_storage", storageId)
  const outing = await ctx.db
    .query("outings")
    .withIndex("by_photo", (q) => q.eq("photoId", storageId))
    .first()
  if (file === null || outing !== null || (await findPhoto(ctx, storageId)) !== null) {
    fail("That photo can't be used. Add it again")
  }
  const problem = getPhotoError({ type: file.contentType ?? "", size: file.size })
  if (problem) fail(problem)
}

/** Ties an uploaded photo to one person and puts it in the team's queue. */
export async function claimPhoto(ctx: MutationCtx, userId: Id<"users">, storageId: Id<"_storage">) {
  await checkFreshPhoto(ctx, storageId)
  const waiting = await ctx.db
    .query("photoOwners")
    .withIndex("by_status", (q) => q.eq("status", "pending"))
    .first()
  await ctx.db.insert("photoOwners", { storageId, userId, status: "pending" })
  // The team hears about the first one, not about every one after it.
  if (waiting === null) await notify(ctx, { kind: "photo" })
}

/** What to save on a hangout so it shows an uploaded picture. The team checks it with the plan. */
export async function claimPicture(ctx: MutationCtx, photoId: Id<"_storage">) {
  await checkFreshPhoto(ctx, photoId)
  return { photoId, imageUrl: (await ctx.storage.getUrl(photoId))! }
}

/** Deletes the file itself, not just the link to it. */
export async function deletePhoto(ctx: MutationCtx, storageId: Id<"_storage">) {
  const photo = await findPhoto(ctx, storageId)
  if (photo !== null) await ctx.db.delete("photoOwners", photo._id)
  if ((await ctx.db.system.get("_storage", storageId)) !== null) await ctx.storage.delete(storageId)
}

export const allPhotoIds = (profile: Doc<"profiles">) => [
  ...profile.photoIds,
  ...(profile.pendingPhotoIds ?? []),
]
