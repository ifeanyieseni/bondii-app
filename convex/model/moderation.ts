import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { fail, findProfile } from "./access"
import { notify } from "./notify"
import { leaveAllOutings } from "./outings"
import { findPhoto } from "./photos"
import { isExplicit, isSuggestive } from "../../lib/chat-rules"
import { formatDay } from "../../lib/format-outing"
import { DAYS_BEFORE_NUMBERS, hasPhoneNumber, isOnlyDigits } from "../../lib/phone-numbers"

const DAY = 24 * 60 * 60 * 1000
const PARTS_CHECKED = 12 // Nobody sends a number in more messages than it has digits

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

/** When two people may share phone numbers. It gives them time to notice a scam. */
export const numbersOpenAt = (room: Doc<"rooms">) => room._creationTime + DAYS_BEFORE_NUMBERS * DAY

/** The digits someone just sent in the messages right before this one, with nothing in between. */
async function digitsBefore(ctx: QueryCtx, roomId: Id<"rooms">, userId: Id<"users">) {
  const latest = await ctx.db
    .query("messages")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .order("desc")
    .take(PARTS_CHECKED)
  const end = latest.findIndex((message) => message.userId !== userId || !isOnlyDigits(message.body))
  return latest.slice(0, end === -1 ? latest.length : end).reverse().map(({ body }) => body)
}

/**
 * Stops a phone number before anyone sees it: in the first days of a private chat, and
 * always in a community, because anyone can join one. People going to a hangout may
 * need to call each other, so its chat allows them.
 */
export async function refusePhoneNumber(
  ctx: QueryCtx,
  userId: Id<"users">,
  room: Doc<"rooms">,
  body: string
) {
  if (room.kind === "hangout") return
  if (room.kind === "direct" && Date.now() >= numbersOpenAt(room)) return
  // A number sent in pieces is still a number.
  const words = isOnlyDigits(body) ? [...(await digitsBefore(ctx, room._id, userId)), body] : [body]
  if (!hasPhoneNumber(words.join(" "))) return
  fail(
    room.kind === "community"
      ? "Not sent. Anyone can join a community, so keep phone numbers out of it"
      : `Not sent. To keep you both safe, you can share phone numbers here from ${formatDay(numbersOpenAt(room))}`
  )
}

/** For an account closed by mistake. */
export async function reopenAccount(ctx: MutationCtx, userId: Id<"users">) {
  const profile = await findProfile(ctx, userId)
  if (profile === null) throw new Error("That person has no profile")
  await ctx.db.patch("profiles", profile._id, { closed: undefined })
  await markWaitingPhotos(ctx, profile, "pending")
}
