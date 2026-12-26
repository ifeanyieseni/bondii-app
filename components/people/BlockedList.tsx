"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { FieldError } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

export function BlockedList() {
  const people = useMemberQuery(api.safety.blocked, {})
  const unblock = useMutation(api.safety.unblock)
  const { run, isBusy, error } = useBusy()

  if (people === undefined) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">Loading blocked people</span>
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
      </div>
    )
  }

  if (people.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>You haven&apos;t blocked anyone</EmptyTitle>
          <EmptyDescription>
            To block someone, open their profile or chat and use the menu at the top.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/guidelines">Community guidelines</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <FieldError>{error}</FieldError>}
      <ul className="flex flex-col gap-3">
        {people.map((person) => (
          <li key={person.userId} className="flex items-center justify-between gap-4">
            <span className="min-w-0 truncate text-sm">{person.name}</span>
            <Button
              type="button"
              variant="outline"
              aria-label={`Unblock ${person.name}`}
              disabled={isBusy}
              onClick={() => run(() => unblock({ userId: person.userId }))}
            >
              Unblock
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
