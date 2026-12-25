"use client"

import { useConvexAuth, usePaginatedQuery } from "convex/react"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { OutingCard } from "@/components/outings/OutingCard"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { revealClassName } from "@/lib/motion"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10

export function OutingList() {
  const { isAuthenticated } = useConvexAuth()
  const { results, status, loadMore } = usePaginatedQuery(
    api.outings.list,
    isAuthenticated ? {} : "skip",
    { initialNumItems: PAGE_SIZE }
  )

  if (status === "LoadingFirstPage") return <OutingListSkeleton />

  if (results.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No outings yet</EmptyTitle>
          <EmptyDescription>
            New ones appear here as soon as they are added. While you wait, read how we keep outings
            safe.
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
    <div className={cn("flex flex-col gap-4", revealClassName)}>
      <ul className="flex flex-col gap-4">
        {results.map((outing) => (
          <li key={outing._id}>
            <OutingCard outing={outing} />
          </li>
        ))}
      </ul>
      {status !== "Exhausted" && (
        <Button
          type="button"
          variant="outline"
          disabled={status === "LoadingMore"}
          onClick={() => loadMore(PAGE_SIZE)}
        >
          {status === "LoadingMore" ? "Loading…" : "Show more"}
        </Button>
      )}
    </div>
  )
}

function OutingListSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading outings</span>
      {[0, 1].map((item) => (
        <Card key={item}>
          {/* Sits where the picture will be, so nothing jumps when it loads. */}
          <Skeleton className="-mt-6 aspect-video w-full rounded-none" />
          <CardContent className="flex flex-col gap-3">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
