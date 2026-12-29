import { v } from "convex/values"
import { mutation } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { giftId } from "./model/gifts"
import { limitTo } from "./model/limits"
import { postMessage } from "./model/messages"
import { charge, paidOrDeclined } from "./model/payments"
import { requireChat } from "./model/rooms"
import { GIFTS } from "../lib/gifts"
import { TEST_CARDS } from "../lib/ticket-rules"

const MAX_KEY_LENGTH = 100

/** Pays for a gift and puts it in a private chat, both or neither. */
export const send = mutation({
  args: {
    roomId: v.id("rooms"),
    gift: giftId,
    card: v.union(...TEST_CARDS.map(({ id }) => v.literal(id))),
    priceKobo: v.number(), // The price on the page. It has to match the real one
    key: v.string(), // Made up by the page for each gift, so a second tap isn't paid for
  },
  returns: paidOrDeclined,
  handler: async (ctx, { roomId, gift: id, card, priceKobo, key }) => {
    const me = await requireMember(ctx)
    const { room, membership, other } = await requireChat(ctx, me.userId, roomId)
    if (other === null) fail("Gifts are only for private chats")
    if (key === "" || key.length > MAX_KEY_LENGTH) fail("Close this and try again")
    const paid = await ctx.db
      .query("gifts")
      .withIndex("by_from_and_key", (q) => q.eq("fromId", me.userId).eq("key", key))
      .first()
    if (paid !== null) return "paid"
    const gift = GIFTS.find((option) => option.id === id)!
    if (gift.priceKobo !== priceKobo) fail("The price has changed. Close this and look again")
    await limitTo(ctx, "sendGift", me.userId)
    if (!charge(card)) return "declined"
    await ctx.db.insert("gifts", {
      fromId: me.userId,
      toId: other.userId,
      gift: id,
      amountKobo: gift.priceKobo,
      provider: "test",
      key,
    })
    await postMessage(ctx, { room, membership }, { body: gift.sent, gift: id })
    return "paid"
  },
})
