"use client"

import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { BuyTicket } from "@/components/outings/BuyTicket"
import { isUnapproved } from "@/components/outings/OutingCard"
import { OutingFacts } from "@/components/outings/OutingFacts"
import { OutingPicture } from "@/components/outings/OutingPicture"
import { PersonAvatar } from "@/components/people/PersonPhoto"
import { PersonRow } from "@/components/people/PersonRow"
import { ConfirmButton } from "@/components/popup/ConfirmButton"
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { FieldError } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { inlineLinkClassName } from "@/lib/form-styles"
import { formatGoing, formatMoment, formatPrice, formatSpots } from "@/lib/format-outing"
import { revealClassName } from "@/lib/motion"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"
import { useRefund } from "@/lib/use-refund"
import { cn } from "@/lib/utils"

type Details = NonNullable<FunctionReturnType<typeof api.outings.get>>

const HANGOUTS = "/group?show=outings"

export function OutingDetails({ id }: { id: string }) {
  const outing = useMemberQuery(api.outings.get, { id })

  if (outing === undefined) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <span className="sr-only">Loading this hangout</span>
        <Skeleton className="aspect-video w-full" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  if (outing === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>This hangout isn&apos;t available</EmptyTitle>
          <EmptyDescription>
            It may have started or been cancelled, or the link is wrong.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href={HANGOUTS}>See all hangouts</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  const { host, isHost, isGoing, status } = outing
  return (
    <div className={cn("flex flex-col gap-6", revealClassName)}>
      <Card>
        {outing.imageUrl && (
          <OutingPicture
            url={outing.imageUrl}
            alt={outing.hasPhoto ? `Picture for ${outing.title}` : ""}
            isWhole={outing.hasPhoto}
            isPrivate={isUnapproved(outing)}
            priority
          />
        )}
        <CardHeader>
          <CardTitle className="break-words"><h1>{outing.title}</h1></CardTitle>
          <CardAction>
            <Badge variant="secondary">{outing.category}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="wrap-anywhere whitespace-pre-line">{outing.description}</p>
          <OutingFacts outing={outing} meetingPoint={outing.meetingPoint} />
          <p className="text-xs text-muted-foreground">
            Times are Lagos time.
            {!isGoing && " Only people who are going see the exact meeting point."}
          </p>
        </CardContent>
        <CardFooter className="justify-between gap-4">
          <span className="font-semibold tabular-nums">{formatPrice(outing.priceKobo)}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatGoing(outing.spotsTotal - outing.spotsLeft)}, {formatSpots(outing.spotsLeft).toLowerCase()}
          </span>
        </CardFooter>
      </Card>

      {!isHost && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold tracking-tight">Host</h2>
          <div className="flex items-center gap-3">
            <PersonAvatar url={host.photoUrl} />
            {host.userId ? (
              <Link href={`/people/${host.userId}`} className={cn(inlineLinkClassName, "text-sm")}>
                {host.name}
              </Link>
            ) : (
              <span className="text-sm">{host.name}</span>
            )}
          </div>
        </section>
      )}

      <Standing outing={outing} />
      {outing.ticket && (isGoing || outing.ticket.refundedAt) && <Ticket ticket={outing.ticket} />}
      {isGoing && status !== "pending" && status !== "declined" && <PeopleGoing id={outing._id} />}
      <WayOut outing={outing} />
    </div>
  )
}

/** The code to show at the door, or what came back. */
function Ticket({ ticket }: { ticket: NonNullable<Details["ticket"]> }) {
  const price = formatPrice(ticket.paidKobo)
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{ticket.refundedAt ? "Refunded" : "Your ticket"}</CardTitle>
        <CardDescription>
          {ticket.refundedAt
            ? `You got ${price} back on ${formatMoment(ticket.refundedAt)}.`
            : `You paid ${price}. Show this code when you arrive.`}
        </CardDescription>
        <CardAction>
          <Badge variant="outline">Test payment</Badge>
        </CardAction>
      </CardHeader>
      {!ticket.refundedAt && (
        <CardContent>
          <p className="font-mono text-2xl font-semibold tracking-widest">{ticket.code}</p>
        </CardContent>
      )}
    </Card>
  )
}

/** What this hangout means for you right now, and the one thing to do about it. */
function Standing({ outing }: { outing: Details }) {
  const { _id: id, status, chatId, note, isGoing, isHost } = outing

  if (status === "pending") {
    return (
      <Notice title="Waiting for approval">
        We check every hangout before other members can see it.{" "}
        <Link href="/notifications?tab=settings" className={inlineLinkClassName}>Turn on notifications</Link>{" "}
        and we&apos;ll tell you.
      </Notice>
    )
  }
  if (status === "declined") {
    return (
      <Notice
        title="This needs a change"
        action={
          <Button asChild variant="brand">
            <Link href={`/outings/new?change=${id}`}>Change it</Link>
          </Button>
        }
      >
        {note}. Then send it again.
      </Notice>
    )
  }
  const chat = chatId && (
    <Button asChild variant={status === "cancelled" ? "outline" : "brand"}>
      <Link href={`/chats/${chatId}`}>Open group chat</Link>
    </Button>
  )
  if (status === "cancelled") {
    return <Notice title="This hangout is cancelled" action={chat}>It isn&apos;t going ahead.</Notice>
  }
  if (isGoing) {
    return (
      <Notice title={isHost ? "You're hosting" : "You're going"} action={chat}>
        Tell a friend where you&apos;ll be, and arrange your own way home.{" "}
        <Link href="/guidelines" className={inlineLinkClassName}>More safety tips</Link>
      </Notice>
    )
  }
  if (status === "past") {
    return <Notice title="This hangout has started">Nobody can join it any more.</Notice>
  }
  if (outing.spotsLeft === 0) {
    return <Notice title="This hangout is full">Look again later, in case someone leaves.</Notice>
  }
  return <Join outing={outing} />
}

function Join({ outing }: { outing: Details }) {
  const join = useMutation(api.outings.join)
  const pay = useMutation(api.payments.pay)
  const { run, isBusy, error } = useBusy()
  const { _id: id, ticket, priceKobo, yourPriceKobo } = outing
  // They left too late for a refund, so their place is paid for.
  const hasTicket = ticket !== null && ticket.refundedAt === null
  const handleJoin = () => run(() => (hasTicket ? pay({ id, card: "works", priceKobo: yourPriceKobo }) : join({ id })))

  return (
    <div className="flex flex-col gap-3">
      {outing.hasSomeoneYouBlocked && (
        <Notice title="Someone you blocked is going">
          They aren&apos;t told that you know. You may prefer a different hangout.
        </Notice>
      )}
      {error && <FieldError>{error}</FieldError>}
      {priceKobo > 0 && !hasTicket ? (
        <BuyTicket outing={outing} />
      ) : (
        <Button type="button" variant="brand" size="xl" disabled={isBusy} onClick={handleJoin}>
          {isBusy ? "Joining…" : hasTicket ? "Come back with your ticket" : "Join hangout"}
        </Button>
      )}
      <p className="text-center text-xs text-muted-foreground">
        People who are going will see your profile.{" "}
        <Link href="/guidelines" className={inlineLinkClassName}>How to stay safe</Link>
      </p>
    </div>
  )
}

interface NoticeProps {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}

function Notice({ title, action, children }: NoticeProps) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{children}</CardDescription>
      </CardHeader>
      {action && <CardFooter>{action}</CardFooter>}
    </Card>
  )
}

function PeopleGoing({ id }: { id: Id<"outings"> }) {
  const people = useMemberQuery(api.outings.people, { id })
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold tracking-tight">Who&apos;s going</h2>
      {people === undefined ? (
        <div role="status" className="flex flex-col gap-3">
          <span className="sr-only">Loading people</span>
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {people.map((person) => (
            <li key={person.userId}>
              <PersonRow person={person} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Leaving, for guests, and calling it off, for the host and the team. */
function WayOut({ outing }: { outing: Details }) {
  const router = useRouter()
  const leave = useMutation(api.outings.leave)
  const cancel = useMutation(api.outings.cancel)
  const { run, isBusy, error, setError } = useBusy()
  const { _id: id, title, status, isHost, isGoing, canCancel } = outing
  const isUnseen = isUnapproved(outing)
  const isPaid = outing.priceKobo > 0
  const { lastRefund, canRefund, endRefunds } = useRefund(outing.startsAt)
  const aboutMoney = canRefund
    ? ` You get ${formatPrice(outing.ticket?.paidKobo ?? 0)} back.`
    : ` You don't get your money back, because refunds ended on ${formatMoment(lastRefund)}. You keep your ticket, and can come back if there is space.`

  const handleLeave = () =>
    run(async () => {
      if ((await leave({ id, withRefund: isPaid && canRefund })) === "left") return
      endRefunds()
      setError("You're still going. Refunds ended while this was open, so you won't get your money back if you leave now")
    })

  const handleCancel = async () => {
    // One nobody else has seen is gone after this, so there is no page to stay on.
    // The team can't open one they called off, unless they were going.
    if (!(await run(() => cancel({ id })))) return
    if (isUnseen) router.replace(HANGOUTS)
    else if (!isGoing) router.replace("/team?tab=hangouts")
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <FieldError>{error}</FieldError>}
      {isGoing && !isHost && status === "upcoming" && (
        <ConfirmButton
          label="Leave hangout"
          title={`Leave ${title}?`}
          description={`Someone else can take your space, and you leave its group chat.${isPaid ? aboutMoney : ""}`}
          confirm="Leave"
          stay="Stay"
          isBusy={isBusy}
          onConfirm={handleLeave}
        />
      )}
      {canCancel && (
        <ConfirmButton
          label={isUnseen ? "Delete hangout" : "Cancel hangout"}
          title={isUnseen ? `Delete ${title}?` : `Cancel ${title}?`}
          description={
            isUnseen
              ? "Nobody else has seen it. This can't be undone."
              : `We tell everyone who is going${isPaid ? " and give them their money back" : ""}. This can't be undone.`
          }
          confirm={isUnseen ? "Delete it" : "Cancel it"}
          stay="Keep it"
          isBusy={isBusy}
          onConfirm={handleCancel}
        />
      )}
    </div>
  )
}
