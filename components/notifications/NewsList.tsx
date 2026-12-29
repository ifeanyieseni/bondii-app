"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { useEffect } from "react"
import { api } from "@/convex/_generated/api"
import { NewsRow } from "@/components/notifications/NewsRow"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { revealClassName } from "@/lib/motion"
import { useMemberPages, useMemberQuery } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 20

/** What happened to you, latest first. Opening it marks everything as seen. */
export function NewsList() {
  const { results, isLoading, hasMore, isLoadingMore, loadMore } = useMemberPages(
    api.news.list,
    {},
    PAGE_SIZE
  )
  const unread = useMemberQuery(api.news.unread, {})
  const markRead = useMutation(api.news.markRead)

  useEffect(() => {
    // Waits for the list, so each row can still show that it is new. Nothing to tell the
    // person if this fails, because the dot then goes away next time.
    if (!isLoading && unread) markRead().catch(console.error)
  }, [isLoading, unread, markRead])

  if (isLoading) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <span className="sr-only">Loading your news</span>
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-full" />
            <Skeleton className="h-10 flex-1" />
          </div>
        ))}
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No news yet</EmptyTitle>
          <EmptyDescription>
            When someone likes you, or something changes with a hangout, you&apos;ll see it here.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/dashboard">Meet people</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className={cn("flex flex-col gap-4", revealClassName)}>
      <ul className="flex flex-col gap-1">
        {results.map((news) => (
          <li key={news._id}><NewsRow news={news} /></li>
        ))}
      </ul>
      {hasMore && (
        <Button type="button" variant="outline" disabled={isLoadingMore} onClick={loadMore}>
          {isLoadingMore ? "Loading…" : "Show more"}
        </Button>
      )}
    </div>
  )
}
