"use client"

import { useMutation } from "convex/react"
import { Gift } from "lucide-react"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { GiftIcon } from "@/components/gifts/GiftIcon"
import { Checkout } from "@/components/payments/Checkout"
import { PriceChoice } from "@/components/payments/PriceChoice"
import { InputGroupButton } from "@/components/ui/input-group"
import { GIFTS, type GiftId } from "@/lib/gifts"
import type { TestCard } from "@/lib/ticket-rules"

const OPTIONS = GIFTS.map(({ id, label, priceKobo }) => ({
  id,
  priceKobo,
  label: (
    <>
      <GiftIcon gift={id} className="size-4 text-brand-gold" />
      {label}
    </>
  ),
}))

/** The gift button in a private chat, and the pop-up it opens. */
export function SendGift({ roomId, name }: { roomId: Id<"rooms">; name: string }) {
  const send = useMutation(api.gifts.send)
  const [giftId, setGiftId] = useState<GiftId>(GIFTS[0].id)
  const [key, setKey] = useState(() => crypto.randomUUID())
  const { priceKobo } = GIFTS.find(({ id }) => id === giftId)!

  const handlePay = async (card: TestCard) => {
    const result = await send({ roomId, gift: giftId, card, priceKobo, key })
    if (result === "paid") setKey(crypto.randomUUID()) // The next one is a new gift.
    return result
  }

  return (
    <Checkout
      title={`Send ${name} a gift`}
      choice={<PriceChoice label="Gift" options={OPTIONS} value={giftId} onChange={setGiftId} />}
      priceKobo={priceKobo}
      terms={`${name} gets a picture in this chat. Nothing is delivered, it can't be turned into money, and you can't get your money back.`}
      onPay={handlePay}
    >
      <InputGroupButton size="icon-sm" aria-label={`Send ${name} a gift`}>
        <Gift />
      </InputGroupButton>
    </Checkout>
  )
}
