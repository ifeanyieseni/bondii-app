import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { v } from "convex/values"
import { memberPrice } from "../../lib/premium"
import { refundUntil, type PaymentResult, type TestCard } from "../../lib/ticket-rules"
import { fail } from "./access"
import { limitTo } from "./limits"
import { premiumUntil } from "./premium"

type Ctx = QueryCtx | MutationCtx

const MOST_TICKETS = 50

// Payments are pretend for now. A real payment company takes the place of charge and
// giveBack, and everything else can stay as it is.

/**
 * Asks the pretend bank for the money. False when it says no. Return that to the page and don't
 * throw it: throwing would undo the count of tries as well, and allow card after card.
 */
export const charge = (card: TestCard) => card !== "declined"

export const paidOrDeclined = v.union(v.literal("paid"), v.literal("declined"))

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

export const isRefundable = (outing: Doc<"outings">) =>
  outing.priceKobo > 0 && Date.now() < refundUntil(outing.startsAt)

/**
 * Takes the price once. Someone who left too late for a refund still has their ticket. Nobody
 * agrees to a price, or to a refund, that has changed since their page showed it.
 */
export async function payFor(
  ctx: MutationCtx,
  outing: Doc<"outings">,
  userId: Id<"users">,
  card: TestCard,
  shown: { priceKobo: number; withRefund?: boolean }
): Promise<PaymentResult> {
  const payment = await findPayment(ctx, outing._id, userId)
  if (payment !== null && payment.refundedAt === undefined) return "paid"
  const amountKobo = await priceFor(ctx, outing, userId)
  if (amountKobo !== shown.priceKobo) fail("The price has changed. Close this and look again")
  if (shown.withRefund && !isRefundable(outing)) return "refunds_ended"
  await limitTo(ctx, "buyTicket", userId)
  if (!charge(card)) return "declined"
  await ctx.db.insert("payments", {
    outingId: outing._id,
    userId,
    amountKobo,
    provider: "test",
    ticket: newTicket(),
  })
  return "paid"
}

/** For someone who leaves. Close to the start, the money stays with the hangout. */
export async function refundOnLeaving(ctx: MutationCtx, outing: Doc<"outings">, userId: Id<"users">) {
  if (!isRefundable(outing)) return
  const payment = await findPayment(ctx, outing._id, userId)
  if (payment !== null) await giveBack(ctx, payment)
}

/** For a hangout that is called off, however late, and also for people who had left. Gives who they are. */
export async function refundEveryone(ctx: MutationCtx, outingId: Id<"outings">) {
  const payments = await paymentsFor(ctx, outingId)
  for (const payment of payments) await giveBack(ctx, payment)
  return payments.map(({ userId }) => userId)
}

/** Tickets someone paid for and hasn't used yet, also when they left too late for a refund. */
export async function unusedTickets(ctx: QueryCtx, userId: Id<"users">) {
  const payments = await ctx.db
    .query("payments")
    .withIndex("by_user_and_refund", (q) => q.eq("userId", userId).eq("refundedAt", undefined))
    .order("desc")
    .take(MOST_TICKETS)
  const found = await Promise.all(
    payments.map(async ({ outingId, amountKobo }) => {
      const outing = await ctx.db.get("outings", outingId)
      return outing?.status === "upcoming" ? { outing, amountKobo } : null
    })
  )
  return found.filter((ticket) => ticket !== null)
}
