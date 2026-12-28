import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { memberPrice } from "../../lib/premium"
import { refundUntil, type TestCard } from "../../lib/ticket-rules"
import { fail } from "./access"
import { premiumUntil } from "./premium"

type Ctx = QueryCtx | MutationCtx

// Payments are pretend for now. A real payment company takes the place of charge and
// giveBack, and everything else can stay as it is.

/** Asks the pretend bank for the money. */
export function charge(card: TestCard) {
  if (card === "declined") fail("The bank turned this card down. Nothing was taken")
}

/** Gives the money back. Safe to call twice. */
async function giveBack(ctx: MutationCtx, payment: Doc<"payments">) {
  if (payment.refundedAt === undefined) {
    await ctx.db.patch("payments", payment._id, { refundedAt: Date.now() })
  }
}

/** What a hangout costs this person. Premium takes something off. */
export async function priceFor(ctx: Ctx, outing: Doc<"outings">, userId: Id<"users">) {
  if (outing.priceKobo === 0 || (await premiumUntil(ctx, userId)) === null) return outing.priceKobo
  return memberPrice(outing.priceKobo)
}

/** Someone's newest payment for a hangout. Only the newest can still be unrefunded. */
export const findPayment = (ctx: Ctx, outingId: Id<"outings">, userId: Id<"users">) =>
  ctx.db
    .query("payments")
    .withIndex("by_outing_and_user", (q) => q.eq("outingId", outingId).eq("userId", userId))
    .order("desc")
    .first()

export const paymentsFor = (ctx: Ctx, outingId: Id<"outings">) =>
  ctx.db
    .query("payments")
    .withIndex("by_outing_and_refund", (q) =>
      q.eq("outingId", outingId).eq("refundedAt", undefined)
    )
    .collect() // One for each person at most, and groups are small

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789" // Without the ones that look alike

/** Read out at the door. It always goes with a name, so it needs no secret. */
const newTicket = () =>
  Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("")

/** Takes the price once. Someone who left too late for a refund still has their ticket. */
export async function payFor(
  ctx: MutationCtx,
  outing: Doc<"outings">,
  userId: Id<"users">,
  card: TestCard,
  shownKobo: number
) {
  const payment = await findPayment(ctx, outing._id, userId)
  if (payment !== null && payment.refundedAt === undefined) return
  const amountKobo = await priceFor(ctx, outing, userId)
  // Premium can run out while the page is open. Nobody pays a price they didn't see.
  if (amountKobo !== shownKobo) fail("The price has changed. Close this and look again")
  charge(card)
  await ctx.db.insert("payments", {
    outingId: outing._id,
    userId,
    amountKobo,
    provider: "test",
    ticket: newTicket(),
  })
}

/** For someone who leaves. Close to the start, the money stays with the hangout. */
export async function refundOnLeaving(ctx: MutationCtx, outing: Doc<"outings">, userId: Id<"users">) {
  if (outing.priceKobo === 0 || Date.now() >= refundUntil(outing.startsAt)) return
  const payment = await findPayment(ctx, outing._id, userId)
  if (payment !== null) await giveBack(ctx, payment)
}

/** For a hangout that is called off, however late, and also for people who had left. */
export async function refundEveryone(ctx: MutationCtx, outingId: Id<"outings">) {
  for (const payment of await paymentsFor(ctx, outingId)) await giveBack(ctx, payment)
}
