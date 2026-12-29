import { v } from "convex/values"
import { mutation } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { addGuest, findOpening } from "./model/outings"
import { paidOrDeclined, payFor } from "./model/payments"
import { TEST_CARDS } from "../lib/ticket-rules"

/** Pays for a hangout and joins it, both or neither. Paying twice only takes the money once. */
export const pay = mutation({
  args: {
    id: v.id("outings"),
    card: v.union(...TEST_CARDS.map(({ id }) => v.literal(id))),
    priceKobo: v.number(), // The price on the page. It has to match the real one
    withRefund: v.optional(v.boolean()), // Whether the page says you can still get your money back
  },
  returns: v.union(paidOrDeclined, v.literal("refunds_ended")),
  handler: async (ctx, { id, card, ...shown }) => {
    const me = await requireMember(ctx)
    const outing = await findOpening(ctx, me, id)
    if (outing === null) return "paid"
    if (outing.priceKobo === 0) fail("This hangout is free. Join it instead")
    const result = await payFor(ctx, outing, me.userId, card, shown)
    if (result === "paid") await addGuest(ctx, outing, me.userId)
    return result
  },
})
