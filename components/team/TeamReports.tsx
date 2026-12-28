"use client"

import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { api } from "@/convex/_generated/api"
import { VoiceNote } from "@/components/chats/VoiceNote"
import { PersonPhoto } from "@/components/people/PersonPhoto"
import { CloseAccountDialog } from "@/components/team/CloseAccountDialog"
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
import { FieldError } from "@/components/ui/field"
import { formatWhen } from "@/lib/format-chat"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

type Report = FunctionReturnType<typeof api.team.reports>[number]

export function TeamReports() {
  const reports = useMemberQuery(api.team.reports, {})

  if (reports === undefined) return <TeamLoading label="Loading reports" />
  if (reports.length === 0) {
    return <TeamEmpty title="No reports waiting" description="New reports show up here on their own." />
  }

  return (
    <ul className="flex flex-col gap-4">
      {reports.map((report) => (
        <li key={report._id}>
          <ReportCard report={report} />
        </li>
      ))}
    </ul>
  )
}

function ReportCard({ report }: { report: Report }) {
  const resolve = useMutation(api.team.resolveReport)
  const removeMessage = useMutation(api.team.removeReportedMessage)
  const reopen = useMutation(api.team.reopenAccount)
  const { run, isBusy, error } = useBusy()
  const { _id: reportId, person, message } = report

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="truncate">
          {person ? `${person.name}, ${person.age}` : "Deleted account"}
        </CardTitle>
        <CardDescription>
          {report.reason}, reported by {report.reporterName}, {formatWhen(report.sentAt)}
        </CardDescription>
        {person?.isClosed && (
          <CardAction>
            <Badge variant="destructive">Closed</Badge>
          </CardAction>
        )}
      </CardHeader>
      {(message || report.details || !!person?.photoUrls.length) && (
        <CardContent className="flex flex-col gap-3">
          {message?.voice && <VoiceNote voice={message.voice} />}
          {message && !message.voice && (
            <blockquote className="border-l-2 border-border pl-3 wrap-anywhere whitespace-pre-wrap">
              {message.body}
            </blockquote>
          )}
          {report.details && (
            <p className="wrap-anywhere whitespace-pre-wrap text-muted-foreground">{report.details}</p>
          )}
          {!!person?.photoUrls.length && (
            <ul className="flex flex-wrap gap-2">
              {person.photoUrls.map((url, index) => (
                <li key={url} className="relative aspect-[4/5] w-20 overflow-hidden rounded-xl">
                  <PersonPhoto url={url} alt={`${person.name}, photo ${index + 1}`} sizes="80px" isPrivate />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      )}
      <CardFooter className="flex-col items-stretch gap-2">
        {error && <FieldError>{error}</FieldError>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={isBusy} onClick={() => run(() => resolve({ reportId }))}>
            Done
          </Button>
          {message?.canRemove && (
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => run(() => removeMessage({ reportId }))}
            >
              Remove message
            </Button>
          )}
          {person?.isClosed && (
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => run(() => reopen({ userId: person.userId }))}
            >
              Reopen account
            </Button>
          )}
          {person && !person.isClosed && !person.isYou && (
            <CloseAccountDialog userId={person.userId} name={person.name} reportId={reportId} />
          )}
        </div>
      </CardFooter>
    </Card>
  )
}
