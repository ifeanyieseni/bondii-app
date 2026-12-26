"use client"

import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { TeamEmpty, TeamLoading } from "@/components/team/TeamStates"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { formatWhen } from "@/lib/format-chat"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

export function ClosedAccounts() {
  const accounts = useMemberQuery(api.team.closedAccounts, {})
  const reopen = useMutation(api.team.reopenAccount)
  const { run, isBusy, error } = useBusy()

  if (accounts === undefined) return <TeamLoading label="Loading closed accounts" />
  if (accounts.length === 0) {
    return <TeamEmpty title="No closed accounts" description="Accounts you or Bondii close are kept here." />
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <FieldError>{error}</FieldError>}
      <ul className="flex flex-col gap-3">
        {accounts.map(({ userId, name, reason, closedAt }) => (
          <li key={userId} className="flex items-center justify-between gap-4">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-sm font-medium">{name}</span>
              <span className="text-xs text-muted-foreground">{reason}, {formatWhen(closedAt)}</span>
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              aria-label={`Reopen ${name}'s account`}
              onClick={() => run(() => reopen({ userId }))}
            >
              Reopen
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
