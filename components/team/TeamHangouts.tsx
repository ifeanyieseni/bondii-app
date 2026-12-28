"use client"

import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { OutingFacts } from "@/components/outings/OutingFacts"
import { OutingPicture } from "@/components/outings/OutingPicture"
import { CloseAccountDialog } from "@/components/team/CloseAccountDialog"
import { PaidHangouts } from "@/components/team/PaidHangouts"
import { TeamEmpty, TeamLoading } from "@/components/team/TeamStates"
import { TurnDownButton } from "@/components/team/TurnDownButton"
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
import { FieldError } from "@/components/ui/field"
import { inlineLinkClassName } from "@/lib/form-styles"
import { OUTING_REASONS } from "@/lib/outing-rules"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

type WaitingHangout = FunctionReturnType<typeof api.team.hangouts>[number]

export function TeamHangouts() {
  return (
    <div className="flex flex-col gap-8">
      <WaitingHangouts />
      <PaidHangouts />
    </div>
  )
}

function WaitingHangouts() {
  const hangouts = useMemberQuery(api.team.hangouts, {})

  if (hangouts === undefined) return <TeamLoading label="Loading hangouts" />
  if (hangouts.length === 0) {
    return <TeamEmpty title="No hangouts waiting" description="New hangouts show up here on their own." />
  }

  return (
    <ul className="flex flex-col gap-4">
      {hangouts.map((hangout) => (
        <li key={hangout._id}>
          <HangoutCard hangout={hangout} />
        </li>
      ))}
    </ul>
  )
}

function HangoutCard({ hangout }: { hangout: WaitingHangout }) {
  const approve = useMutation(api.team.approveHangout)
  const decline = useMutation(api.team.declineHangout)
  const { run, isBusy, error } = useBusy()
  const { _id: id, host } = hangout

  return (
    <Card size="sm">
      {hangout.photoUrl && (
        <OutingPicture url={hangout.photoUrl} alt="The picture they sent" isWhole isPrivate />
      )}
      <CardHeader>
        <CardTitle className="break-words">{hangout.title}</CardTitle>
        <CardDescription>
          From{" "}
          <Link href={`/people/${host.userId}`} className={inlineLinkClassName}>
            {host.name}, {host.age}
          </Link>
          , for {hangout.spotsTotal} people
        </CardDescription>
        <CardAction>
          <Badge variant="secondary">{hangout.category}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="wrap-anywhere whitespace-pre-line">{hangout.description}</p>
        <OutingFacts outing={hangout} meetingPoint={hangout.meetingPoint} />
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-2">
        {error && <FieldError>{error}</FieldError>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={isBusy} onClick={() => run(() => approve({ id }))}>
            Approve
          </Button>
          <TurnDownButton
            reasons={OUTING_REASONS}
            isBusy={isBusy}
            onChoose={(reason) => run(() => decline({ id, reason }))}
          />
          <CloseAccountDialog userId={host.userId} name={host.name} />
        </div>
      </CardFooter>
    </Card>
  )
}
