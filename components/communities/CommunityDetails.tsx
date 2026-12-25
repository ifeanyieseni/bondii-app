"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { JoinButton } from "@/components/communities/JoinButton"
import { PersonAvatar } from "@/components/people/PersonPhoto"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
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
import { errorMessage } from "@/lib/error-message"
import { formatMembers } from "@/lib/format-chat"
import { revealClassName } from "@/lib/motion"
import { useMemberPages, useMemberQuery } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

export function CommunityDetails({ id }: { id: string }) {
  const community = useMemberQuery(api.communities.get, { id })
  const leave = useMutation(api.communities.leave)
  const [error, setError] = useState<string | null>(null)

  if (community === undefined) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <span className="sr-only">Loading this community</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-20" />
        <Skeleton className="h-10" />
      </div>
    )
  }

  if (community === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>This community isn&apos;t available</EmptyTitle>
          <EmptyDescription>The link may be wrong.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/dashboard">See communities</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  const handleLeave = async () => {
    setError(null)
    try {
      await leave({ roomId: community._id })
    } catch (problem) {
      setError(errorMessage(problem))
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", revealClassName)}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-h2 break-words">{community.name}</h1>
          <Badge variant="outline">{community.topic}</Badge>
        </div>
        <p className="text-sm break-words text-muted-foreground">{community.description}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {formatMembers(community.memberCount)}
        </p>
      </div>
      <JoinButton community={community} size="lg" />

      {community.isMember && (
        <>
          <MemberList roomId={community._id} />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="outline">Leave community</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Leave {community.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  You will stop getting its messages. You can join again at any time.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Stay</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={handleLeave}>Leave</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          {error && <FieldError>{error}</FieldError>}
        </>
      )}
    </div>
  )
}

function MemberList({ roomId }: { roomId: Id<"rooms"> }) {
  const { results, isLoading, hasMore, isLoadingMore, loadMore } = useMemberPages(
    api.communities.members,
    { roomId },
    20
  )

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold tracking-tight">Members</h2>
      {isLoading ? (
        <div role="status" className="flex flex-col gap-3">
          <span className="sr-only">Loading members</span>
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : (
        <ul className="flex flex-col gap-1">
          {results.map((person) => (
            <li key={person.userId}>
              <Link
                href={`/people/${person.userId}`}
                className="-mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-brand-gold"
              >
                <PersonAvatar url={person.photoUrl} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">{person.name}, {person.age}</span>
                  <span className="truncate text-xs text-muted-foreground">{person.area}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {hasMore && !isLoading && (
        <Button type="button" variant="outline" disabled={isLoadingMore} onClick={loadMore}>
          {isLoadingMore ? "Loading…" : "Show more"}
        </Button>
      )}
    </section>
  )
}
