"use client"

import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { OutingCard, type Outing } from "@/components/outings/OutingCard"
import { Button } from "@/components/ui/button"
import {
  Card,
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
import { Skeleton } from "@/components/ui/skeleton"
import { revealClassName } from "@/lib/motion"
import { useMemberPages, useMemberQuery } from "@/lib/use-member-query"
import { useUrlChoice } from "@/lib/use-url-choice"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10
const PLACES = [
  { id: "all", label: "Everywhere" },
  { id: "near", label: "In your state" },
] as const

export function OutingList() {
  const mine = useMemberQuery(api.outings.mine, {})
  return (
    <div className="flex flex-col gap-8">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Prefer to meet as a group?</CardTitle>
          <CardDescription>Plan a hangout and let other members join. It&apos;s free.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild variant="brand">
            <Link href="/outings/new">Create a hangout</Link>
          </Button>
        </CardFooter>
      </Card>
      {!!mine?.length && (
        <section className={cn("flex flex-col gap-4", revealClassName)}>
          <h2 className="font-semibold tracking-tight">Your hangouts</h2>
          <Cards outings={mine} />
        </section>
      )}
      <ComingUp hasOwn={!!mine?.length} />
    </div>
  )
}

function ComingUp({ hasOwn }: { hasOwn: boolean }) {
  const [place, setPlace] = useUrlChoice("where", PLACES.map(({ id }) => id))
  const { results, isLoading, hasMore, isLoadingMore, loadMore } = useMemberPages(
    api.outings.list,
    { nearMe: place === "near" },
    PAGE_SIZE
  )
  // Yours are at the top already.
  const others = results.filter(({ isGoing }) => !isGoing)

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold tracking-tight">Coming up</h2>
        <div role="group" aria-label="Which hangouts to show" className="flex gap-2">
          {PLACES.map(({ id, label }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={id === place ? "default" : "outline"}
              aria-pressed={id === place}
              onClick={() => setPlace(id)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <div role="status" className="flex flex-col gap-4">
          <span className="sr-only">Loading hangouts</span>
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
      ) : others.length === 0 && !hasMore ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{hasOwn ? "Nothing else yet" : "No hangouts yet"}</EmptyTitle>
            <EmptyDescription>
              {place === "near"
                ? "Nothing is planned in your state. Look everywhere, or plan the first one."
                : "New ones appear here as soon as we approve them. You could plan the first one."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            {place === "near" ? (
              <Button type="button" variant="outline" onClick={() => setPlace("all")}>
                Look everywhere
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/guidelines">How we keep hangouts safe</Link>
              </Button>
            )}
          </EmptyContent>
        </Empty>
      ) : (
        <div className={cn("flex flex-col gap-4", revealClassName)}>
          <Cards outings={others} />
          {hasMore && (
            <Button type="button" variant="outline" disabled={isLoadingMore} onClick={loadMore}>
              {isLoadingMore ? "Loading…" : "Show more"}
            </Button>
          )}
        </div>
      )}
    </section>
  )
}

function Cards({ outings }: { outings: Outing[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {outings.map((outing) => (
        <li key={outing._id}>
          <OutingCard outing={outing} />
        </li>
      ))}
    </ul>
  )
}
