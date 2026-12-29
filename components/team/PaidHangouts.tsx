"use client"

import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { OutingFacts } from "@/components/outings/OutingFacts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { inlineLinkClassName } from "@/lib/form-styles"
import { formatMoment, formatPrice } from "@/lib/format-outing"
import { cancelUntil } from "@/lib/ticket-rules"
import { useIsBefore } from "@/lib/use-is-before"
import { useMemberQuery } from "@/lib/use-member-query"

type PaidHangout = FunctionReturnType<typeof api.team.paidHangouts>[number]

/** Bondii's own hangouts, with the guest list to check at the door. */
export function PaidHangouts() {
  const hangouts = useMemberQuery(api.team.paidHangouts, {})
  return (
    <section className="flex flex-col gap-4">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Paid hangouts</CardTitle>
          <CardDescription>
            Only the team can charge. Payments are a test for now, so no real money comes in.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild>
            <Link href="/team/hangouts/new">Add a paid hangout</Link>
          </Button>
        </CardFooter>
      </Card>
      {hangouts === undefined ? (
        <div role="status">
          <span className="sr-only">Loading paid hangouts</span>
          <Skeleton className="h-40" />
        </div>
      ) : (
        hangouts.length > 0 && (
          <ul className="flex flex-col gap-4">
            {hangouts.map((hangout) => (
              <li key={hangout._id}>
                <PaidCard hangout={hangout} />
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  )
}

function PaidCard({ hangout }: { hangout: PaidHangout }) {
  const { guests, spotsTotal, priceKobo, paidKobo } = hangout
  const isOver = !useIsBefore(hangout.endsAt)
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="break-words">{hangout.title}</CardTitle>
        <CardDescription className="tabular-nums">
          {guests.length} of {spotsTotal} going, {formatPrice(priceKobo)} each
        </CardDescription>
        <CardAction>
          <Badge variant="secondary" className="tabular-nums">
            {paidKobo === 0 ? "Nothing paid yet" : `${formatPrice(paidKobo)} in test payments`}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <OutingFacts outing={hangout} />
        {isOver && (
          <p className="text-sm text-muted-foreground">
            It&apos;s over. If it didn&apos;t go ahead, open it and cancel it before{" "}
            {formatMoment(cancelUntil(hangout.endsAt))} to give everyone their money back.
          </p>
        )}
        {guests.length > 0 && (
          <ul aria-label="Guests and their tickets" className="flex flex-col gap-2">
            {guests.map(({ userId, name, ticket }) => (
              <li key={userId} className="flex items-baseline justify-between gap-4">
                <Link href={`/people/${userId}`} className={inlineLinkClassName}>{name}</Link>
                <span className="font-mono tabular-nums">{ticket ?? "No ticket"}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <CardFooter>
        <Button asChild variant="outline">
          <Link href={`/outings/${hangout._id}`}>Open</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
