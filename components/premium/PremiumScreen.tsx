"use client"

import { useMutation } from "convex/react"
import { RotateCcw, SlidersHorizontal, Ticket } from "lucide-react"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import { Checkout } from "@/components/payments/Checkout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDay, formatPrice } from "@/lib/format-outing"
import { DISCOUNT, PLANS, type PlanId } from "@/lib/premium"
import { usePremiumEnd } from "@/lib/use-premium"

const PERKS = [
  {
    icon: SlidersHorizontal,
    title: "More filters",
    text: "On Home and Explore, choose by what people are looking for, an interest, or when they're free.",
  },
  {
    icon: RotateCcw,
    title: "A second look",
    text: "See everyone you passed on, under Loved, and bring back anyone you like.",
  },
  {
    icon: Ticket,
    title: `${DISCOUNT}% off paid hangouts`,
    text: "Every ticket from the Bondii team costs you less.",
  },
]

export function PremiumScreen() {
  const endsAt = usePremiumEnd()

  if (endsAt === undefined) {
    return (
      <div role="status" className="flex flex-col gap-6">
        <span className="sr-only">Loading Premium</span>
        <Skeleton className="h-56" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {endsAt !== null && (
        <Card size="sm" role="status">
          <CardHeader>
            <CardTitle>You have Premium</CardTitle>
            <CardDescription>
              Until {formatDay(endsAt)}. It ends by itself, and other members can&apos;t see that
              you have it.
            </CardDescription>
            <CardAction>
              <Badge variant="outline">Test payment</Badge>
            </CardAction>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>What you get</CardTitle>
          <CardDescription>
            Meeting people, seeing who likes you, chatting and everything that keeps you safe stay
            free for everyone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-4">
            {PERKS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-gold" />
                <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                  <span className="font-medium">{title}</span>
                  <span className="text-muted-foreground">{text}</span>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <BuyPremium endsAt={endsAt} />
    </div>
  )
}

function BuyPremium({ endsAt }: { endsAt: number | null }) {
  const buy = useMutation(api.premium.buy)
  const [planId, setPlanId] = useState<PlanId>("month")
  const plan = PLANS.find(({ id }) => id === planId)!
  const isActive = endsAt !== null

  return (
    <section aria-labelledby="choose-length" className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 id="choose-length" className="font-semibold tracking-tight">
          {isActive ? "Add more days" : "Choose how long"}
        </h2>
        {isActive && (
          <p className="text-sm text-muted-foreground">They start after the days you have left.</p>
        )}
      </div>
      <RadioGroup value={planId} onValueChange={(value) => setPlanId(value as PlanId)}>
        {PLANS.map(({ id, label, days, priceKobo }) => {
          const saved = (PLANS[0].priceKobo * days) / PLANS[0].days - priceKobo
          return (
            <div key={id} className="flex items-center gap-3">
              <RadioGroupItem id={id} value={id} />
              <Label htmlFor={id} className="flex-1">
                {label}
                {saved > 0 && <Badge variant="secondary">Save {formatPrice(saved)}</Badge>}
                <span className="ml-auto tabular-nums">{formatPrice(priceKobo)}</span>
              </Label>
            </div>
          )
        })}
      </RadioGroup>
      <Checkout
        title="Pay for Premium"
        lines={[{ label: "Premium", value: plan.label }]}
        priceKobo={plan.priceKobo}
        terms="You pay once. It doesn't renew by itself, and you can't get the money back afterwards."
        onPay={(card) => buy({ plan: planId, card, endsAt })}
      >
        <Button type="button" variant="brand" size="xl" className="w-full">
          {isActive ? `Add ${plan.label}` : `Get Premium for ${formatPrice(plan.priceKobo)}`}
        </Button>
      </Checkout>
      <p className="text-center text-xs text-muted-foreground">
        For now this is a test payment. No real money is taken.
      </p>
    </section>
  )
}
