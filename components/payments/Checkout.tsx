"use client"

import { useId, useState } from "react"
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
import { formatPrice } from "@/lib/format-outing"
import { TEST_CARDS, type TestCard } from "@/lib/ticket-rules"
import { useBusy } from "@/lib/use-busy"

interface CheckoutProps {
  /** The button that opens it. */
  children: React.ReactNode
  title: string
  /** Something to choose first. It can change the price. */
  choice?: React.ReactNode
  /** What is being bought. The price comes after it. */
  lines?: { label: string; value: string }[]
  priceKobo: number
  /** What happens to the money later. */
  terms: string
  onPay: (card: TestCard) => Promise<unknown>
}

/** Every payment goes through here. It closes once the payment has worked. */
export function Checkout({
  children,
  title,
  choice,
  lines = [],
  priceKobo,
  terms,
  onPay,
}: CheckoutProps) {
  const id = useId()
  const { run, isBusy, error, setError } = useBusy()
  const [isOpen, setIsOpen] = useState(false)
  const [card, setCard] = useState<TestCard>("works")
  const price = formatPrice(priceKobo)

  const handleOpenChange = (open: boolean) => {
    if (open) setError(null)
    setIsOpen(open)
  }
  const handlePay = async () => {
    if (await run(() => onPay(card))) setIsOpen(false)
  }

  return (
    <Popup open={isOpen} onOpenChange={handleOpenChange}>
      <PopupTrigger>{children}</PopupTrigger>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>{title}</PopupTitle>
          <PopupDescription>
            This is a test payment. No real money is taken, and we never ask for your card.
          </PopupDescription>
        </PopupHeader>
        <PopupBody>
          {choice}
          <dl className="flex flex-col gap-3 text-sm">
            {[...lines, { label: "You pay", value: price }].map(({ label, value }) => (
              <div key={label} className="flex items-start justify-between gap-4 last:font-semibold">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 text-right wrap-anywhere tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">{terms}</p>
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
          <Button type="button" variant="brand" disabled={isBusy} onClick={handlePay}>
            {isBusy ? "Paying…" : `Pay ${price}`}
            <Badge variant="outline">Test</Badge>
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
