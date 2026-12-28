import { v } from "convex/values"
import { mutation } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { addGuest, findOpening } from "./model/outings"
import { payFor } from "./model/payments"
import { TEST_CARDS } from "../lib/ticket-rules"

/** Pays for a hangout and joins it, both or neither. Paying twice only takes the money once. */
export const pay = mutation({
  args: {
    id: v.id("outings"),
    card: v.union(...TEST_CARDS.map(({ id }) => v.literal(id))),
    priceKobo: v.number(), // The price on the page. It has to match the real one
  },
  returns: v.null(),
  handler: async (ctx, { id, card, priceKobo }) => {
    const me = await requireMember(ctx)
    const outing = await findOpening(ctx, me, id)
    if (outing === null) return null
    if (outing.priceKobo === 0) fail("This hangout is free. Join it instead")
    await payFor(ctx, outing, me.userId, card, priceKobo)
    await addGuest(ctx, outing, me.userId)
    return null
  },
})
