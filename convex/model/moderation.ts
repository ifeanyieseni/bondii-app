import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { fail, findProfile } from "./access"
import { notify } from "./notify"
import { leaveAllOutings } from "./outings"
import { findPhoto } from "./photos"
import { isExplicit, isSuggestive } from "../../lib/chat-rules"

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
  await leaveAllOutings(ctx, userId)
}

/** For words that wait to be saved or checked, so nobody loses an account over them. */
export function refuseSexualWords(texts: string[], what: string) {
  // One at a time, so the end of one answer and the start of the next never read as one phrase.
  if (texts.some((text) => isExplicit(text) || isSuggestive(text))) {
    fail(`Your ${what} breaks our community guidelines. Change what you wrote and try again`)
  }
}

/**
 * Checks words before anyone else can see them. Suggestive ones are refused. Explicit
 * ones close the account at once and the team gets a report, so a mistake can be put
 * right. True when the account was closed.
 */
export async function closeForWords(
  ctx: MutationCtx,
  userId: Id<"users">,
  roomId: Id<"rooms">,
  body: string
) {
  if (isExplicit(body)) {
    await ctx.db.insert("reports", {
      reporterId: null,
      reportedId: userId,
      reason: "sexual",
      details: "Stopped before anyone saw it. The account was closed automatically.",
      message: { roomId, body },
      status: "open",
    })
    await notify(ctx, { kind: "report" })
    await closeAccount(ctx, userId, "Sexual content in a message")
    return true
  }
  if (isSuggestive(body)) {
    fail("Not sent. Bondii is no place for sexual talk, so please say it another way")
  }
  return false
}

/** For an account closed by mistake. */
export async function reopenAccount(ctx: MutationCtx, userId: Id<"users">) {
  const profile = await findProfile(ctx, userId)
  if (profile === null) throw new Error("That person has no profile")
  await ctx.db.patch("profiles", profile._id, { closed: undefined })
  await markWaitingPhotos(ctx, profile, "pending")
}
