"use client"

import { useMutation } from "convex/react"
import { useId, useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Outing } from "@/components/outings/OutingCard"
import {
  Popup,
  PopupBody,
  PopupClose,
  PopupContent,
  PopupDescription,
  PopupFooter,
  PopupHeader,
  PopupTitle,
  PopupTrigger,
} from "@/components/popup/Popup"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatDay, formatMoment, formatPrice, formatTimes } from "@/lib/format-outing"
import { refundUntil, TEST_CARDS, type TestCard } from "@/lib/ticket-rules"
import { useBusy } from "@/lib/use-busy"

/** The checkout. It closes by itself once you are going, because the page then shows your ticket. */
export function BuyTicket({ outing }: { outing: Outing }) {
  const id = useId()
  const pay = useMutation(api.payments.pay)
  const { run, isBusy, error } = useBusy()
  const [card, setCard] = useState<TestCard>("works")
  const lastRefund = refundUntil(outing.startsAt)
  const [canRefund] = useState(() => Date.now() < lastRefund)
  const price = formatPrice(outing.priceKobo)

  return (
    <Popup>
      <PopupTrigger>
        <Button type="button" variant="brand" size="xl">Get a ticket for {price}</Button>
      </PopupTrigger>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>Pay for your ticket</PopupTitle>
          <PopupDescription>
            This is a test payment. No real money is taken, and we never ask for your card.
          </PopupDescription>
        </PopupHeader>
        <PopupBody>
          <dl className="flex flex-col gap-3 text-sm">
            <Line label="Hangout">{outing.title}</Line>
            <Line label="When">
              {formatDay(outing.startsAt)}, {formatTimes(outing.startsAt, outing.endsAt)}
            </Line>
            <Line label="1 ticket">
              <span className="font-semibold tabular-nums">{price}</span>
            </Line>
          </dl>
          <p className="text-sm text-muted-foreground">
            {canRefund
              ? `Leave before ${formatMoment(lastRefund)} and you get your money back. After that you don't, unless we cancel.`
              : "It starts in less than 24 hours, so you only get your money back if we cancel."}
          </p>
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">Test card</legend>
            <RadioGroup value={card} onValueChange={(value) => setCard(value as TestCard)}>
              {TEST_CARDS.map((option) => (
                <div key={option.id} className="flex items-center gap-3">
                  <RadioGroupItem id={`${id}-${option.id}`} value={option.id} />
                  <Label htmlFor={`${id}-${option.id}`}>{option.label}</Label>
                </div>
              ))}
            </RadioGroup>
          </fieldset>
          {error && <FieldError>{error}</FieldError>}
        </PopupBody>
        <PopupFooter>
          <PopupClose>
            <Button type="button" variant="outline" disabled={isBusy}>Not now</Button>
          </PopupClose>
          <Button
            type="button"
            variant="brand"
            disabled={isBusy}
            onClick={() => run(() => pay({ id: outing._id, card }))}
          >
            {isBusy ? "Paying…" : `Pay ${price}`}
            <Badge variant="outline">Test</Badge>
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{children}</dd>
    </div>
  )
}
