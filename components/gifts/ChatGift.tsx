import { GiftIcon } from "@/components/gifts/GiftIcon"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { GIFTS, type GiftId } from "@/lib/gifts"

interface ChatGiftProps {
  gift: GiftId
  isMine: boolean
  /** The person you are chatting with. */
  name: string
}

/** A gift, among the messages. */
export function ChatGift({ gift, isMine, name }: ChatGiftProps) {
  return (
    // A card header takes no width from its words, so the card needs its own.
    <Card size="sm" className="w-64 max-w-full">
      <CardHeader>
        <GiftIcon gift={gift} className="size-10 text-brand-gold" />
        <CardTitle>{GIFTS.find(({ id }) => id === gift)?.label}</CardTitle>
        <CardDescription>
          {isMine ? `Your gift to ${name}` : `A gift from ${name}. You don't owe anything back.`}
        </CardDescription>
      </CardHeader>
    </Card>
  )
}
