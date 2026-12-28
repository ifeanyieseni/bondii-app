"use client"

import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import { TeamEmpty, TeamLoading } from "@/components/team/TeamStates"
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { formatWhen } from "@/lib/format-chat"
import { MAX_HELP_LENGTH } from "@/lib/help"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

type HelpRequest = FunctionReturnType<typeof api.team.helpRequests>[number]

export function TeamHelp() {
  const requests = useMemberQuery(api.team.helpRequests, {})

  if (requests === undefined) return <TeamLoading label="Loading messages" />
  if (requests.length === 0) {
    return <TeamEmpty title="Nobody is waiting for help" description="New messages show up here on their own." />
  }

  return (
    <ul className="flex flex-col gap-4">
      {requests.map((request) => (
        <li key={request._id}>
          <HelpCard request={request} />
        </li>
      ))}
    </ul>
  )
}

function HelpCard({ request }: { request: HelpRequest }) {
  const answer = useMutation(api.team.answerHelp)
  const [reply, setReply] = useState("")
  const { run, isBusy, error } = useBusy()
  const { _id: id, person } = request

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    return run(() => answer({ id, reply }))
  }

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="truncate">{person.name}</CardTitle>
        <CardDescription>
          {request.topic}, {formatWhen(request.sentAt)}
        </CardDescription>
        {person.isClosed && (
          <CardAction>
            <Badge variant="destructive">Closed</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <p className="wrap-anywhere whitespace-pre-wrap">{request.body}</p>
      </CardContent>
      <CardFooter>
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor={`reply-${id}`}>Your reply</FieldLabel>
            <Textarea
              id={`reply-${id}`}
              maxLength={MAX_HELP_LENGTH}
              value={reply}
              aria-invalid={!!error}
              onChange={(event) => setReply(event.target.value)}
            />
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isBusy || !reply.trim()}>Send reply</Button>
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => run(() => answer({ id, reply: null }))}
            >
              Close without a reply
            </Button>
          </div>
        </form>
      </CardFooter>
    </Card>
  )
}
