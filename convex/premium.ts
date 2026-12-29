import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { requireMember, requireNotPaused } from "./model/access"
import { limitTo } from "./model/limits"
import { charge, paidOrDeclined } from "./model/payments"
import { premiumUntil } from "./model/premium"
import { PLANS } from "../lib/premium"
import { TEST_CARDS } from "../lib/ticket-rules"

const DAY = 24 * 60 * 60 * 1000

/** Your own Premium. Other members are never told that you have it. */
export const mine = query({
  args: {},
  returns: v.object({ endsAt: v.union(v.number(), v.null()) }),
  handler: async (ctx) => ({ endsAt: await premiumUntil(ctx, (await requireMember(ctx)).userId) }),
})

/**
 * Pays once for Premium, or adds days to what is left. The page sends the end date it
 * shows. When that has moved on, an earlier tap was already paid for, so nothing happens.
 */
export const buy = mutation({
  args: {
    plan: v.union(...PLANS.map(({ id }) => v.literal(id))),
    card: v.union(...TEST_CARDS.map(({ id }) => v.literal(id))),
    endsAt: v.union(v.number(), v.null()),
  },
  returns: paidOrDeclined,
  handler: async (ctx, { plan: planId, card, endsAt }) => {
    const me = await requireMember(ctx)
    requireNotPaused(me)
    const current = await premiumUntil(ctx, me.userId)
    if (current !== null && current !== endsAt) return "paid"
    await limitTo(ctx, "buyPremium", me.userId)
    if (!charge(card)) return "declined"
    const plan = PLANS.find(({ id }) => id === planId)!
    await ctx.db.insert("premium", {
      userId: me.userId,
      plan: plan.id,
      amountKobo: plan.priceKobo,
      provider: "test",
      endsAt: (current ?? Date.now()) + plan.days * DAY,
    })
    return "paid"
  },
})
