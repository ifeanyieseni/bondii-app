"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import type { Outing } from "@/components/outings/OutingCard"
import { Checkout } from "@/components/payments/Checkout"
import { Button } from "@/components/ui/button"
import { inlineLinkClassName } from "@/lib/form-styles"
import { formatDay, formatMoment, formatPrice, formatTimes } from "@/lib/format-outing"
import { DISCOUNT, memberPrice } from "@/lib/premium"
import type { TestCard } from "@/lib/ticket-rules"
import { usePremiumEnd } from "@/lib/use-premium"
import { useRefund } from "@/lib/use-refund"

interface BuyTicketProps {
  outing: Outing & { yourPriceKobo: number }
}

/** Gone once you are going, because the page then shows your ticket. */
export function BuyTicket({ outing }: BuyTicketProps) {
  const pay = useMutation(api.payments.pay)
  const { _id: id, title, startsAt, endsAt, priceKobo, yourPriceKobo } = outing
  const { lastRefund, canRefund, endRefunds } = useRefund(startsAt)
  // Premium can end while this is open, and then the full price is back.
  const price = usePremiumEnd() === null ? priceKobo : yourPriceKobo
  const hasDiscount = price < priceKobo

  const handlePay = async (card: TestCard) => {
    const result = await pay({ id, card, priceKobo: price, withRefund: canRefund })
    if (result === "refunds_ended") endRefunds()
    return result
  }

  return (
    <div className="flex flex-col gap-2">
      <Checkout
        title="Pay for your ticket"
        lines={[
          { label: "Hangout", value: title },
          { label: "When", value: `${formatDay(startsAt)}, ${formatTimes(startsAt, endsAt)}` },
          ...(hasDiscount ? [{ label: "Full price", value: formatPrice(priceKobo) }] : []),
        ]}
        priceKobo={price}
        terms={
          canRefund
            ? `Leave before ${formatMoment(lastRefund)} and you get your money back. After that you don't, unless we cancel.`
            : "It starts in less than 24 hours, so you only get your money back if we cancel."
        }
        onPay={handlePay}
      >
        <Button type="button" variant="brand" size="xl">
          Get a ticket for {formatPrice(price)}
        </Button>
      </Checkout>
      <p className="text-center text-xs text-muted-foreground">
        {hasDiscount ? (
          `That's ${DISCOUNT}% off, because you have Premium.`
        ) : (
          <>
            It&apos;s {formatPrice(memberPrice(priceKobo))} with{" "}
            <Link href="/premium" className={inlineLinkClassName}>Premium</Link>.
          </>
        )}
      </p>
    </div>
  )
}
