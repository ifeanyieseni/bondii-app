"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Outing } from "@/components/outings/OutingCard"
import { Checkout } from "@/components/payments/Checkout"
import { Button } from "@/components/ui/button"
import { inlineLinkClassName } from "@/lib/form-styles"
import { formatDay, formatMoment, formatPrice, formatTimes } from "@/lib/format-outing"
import { DISCOUNT, memberPrice } from "@/lib/premium"
import { refundUntil } from "@/lib/ticket-rules"

interface BuyTicketProps {
  outing: Outing & { yourPriceKobo: number }
}

/** Gone once you are going, because the page then shows your ticket. */
export function BuyTicket({ outing }: BuyTicketProps) {
  const pay = useMutation(api.payments.pay)
  const { _id: id, title, startsAt, endsAt, priceKobo, yourPriceKobo } = outing
  const lastRefund = refundUntil(startsAt)
  const [canRefund] = useState(() => Date.now() < lastRefund)
  const hasDiscount = yourPriceKobo < priceKobo

  return (
    <div className="flex flex-col gap-2">
      <Checkout
        title="Pay for your ticket"
        lines={[
          { label: "Hangout", value: title },
          { label: "When", value: `${formatDay(startsAt)}, ${formatTimes(startsAt, endsAt)}` },
          ...(hasDiscount ? [{ label: "Full price", value: formatPrice(priceKobo) }] : []),
        ]}
        priceKobo={yourPriceKobo}
        terms={
          canRefund
            ? `Leave before ${formatMoment(lastRefund)} and you get your money back. After that you don't, unless we cancel.`
            : "It starts in less than 24 hours, so you only get your money back if we cancel."
        }
        onPay={(card) => pay({ id, card, priceKobo: yourPriceKobo })}
      >
        <Button type="button" variant="brand" size="xl">
          Get a ticket for {formatPrice(yourPriceKobo)}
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
