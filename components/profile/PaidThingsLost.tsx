import type { FunctionReturnType } from "convex/server"
import { api } from "@/convex/_generated/api"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDay, formatPrice } from "@/lib/format-outing"
import { useIsBefore } from "@/lib/use-is-before"
import { useMemberQuery } from "@/lib/use-member-query"
import { useRefund } from "@/lib/use-refund"

type PaidFor = FunctionReturnType<typeof api.accounts.paidFor>

/** What someone paid for and loses when they delete their account. Nothing when that is nothing. */
export function PaidThingsLost() {
  const paidFor = useMemberQuery(api.accounts.paidFor, {})
  const premiumEndsAt = paidFor?.premiumEndsAt ?? 0
  const hasPremium = useIsBefore(premiumEndsAt) && premiumEndsAt > 0

  if (paidFor === undefined) {
    return (
      <div role="status">
        <span className="sr-only">Checking what you paid for</span>
        <Skeleton className="h-10" />
      </div>
    )
  }
  if (!hasPremium && paidFor.tickets.length === 0) return null
  return (
    <section aria-labelledby="paid-things" className="flex flex-col gap-2 text-sm">
      <h3 id="paid-things" className="font-medium">What you paid for</h3>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
        {hasPremium && (
          <li>You lose Premium, which runs until {formatDay(premiumEndsAt)}. You don&apos;t get money back for it.</li>
        )}
        {paidFor.tickets.map((ticket) => (
          <TicketLost key={ticket.id} ticket={ticket} />
        ))}
      </ul>
    </section>
  )
}

function TicketLost({ ticket }: { ticket: PaidFor["tickets"][number] }) {
  const { canRefund } = useRefund(ticket.startsAt)
  return (
    <li className="wrap-anywhere">
      You lose your ticket for {ticket.title}.{" "}
      {canRefund
        ? `You get ${formatPrice(ticket.paidKobo)} back.`
        : "You don't get your money back, because it's too late for a refund."}
    </li>
  )
}
