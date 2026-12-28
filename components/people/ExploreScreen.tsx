"use client"

import { Heart, X } from "lucide-react"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { PausedNotice } from "@/components/account/PauseAccount"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { useChoose } from "@/components/people/ChoiceProvider"
import { ExploreFilter } from "@/components/people/ExploreFilter"
import { PersonTile } from "@/components/people/PersonTile"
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
import { isSameFilter, NO_FILTERS, toQuery, usePeopleFilter } from "@/lib/people-filter"
import { useMemberPages, useMemberQuery } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 20

export function ExploreScreen() {
  const { filters, setFilters } = usePeopleFilter()
  const args = toQuery(filters)
  const isPaused = useMemberQuery(api.profiles.mine, {})?.isPaused

  return (
    <div className="flex flex-col">
      <DashboardHeader
        title="Explore"
        action={<ExploreFilter filters={filters} onChange={setFilters} />}
      />
      <main className="px-6 pt-4 pb-32 text-foreground">
        {isPaused ? (
          <PausedNotice />
        ) : (
          <PeopleGrid
            key={JSON.stringify(args)} // A new filter starts from the first page again
            isFiltered={!isSameFilter(filters, NO_FILTERS)}
            onClear={() => setFilters(NO_FILTERS)}
            args={args}
          />
        )}
      </main>
    </div>
  )
}

interface PeopleGridProps {
  args: ReturnType<typeof toQuery>
  isFiltered: boolean
  onClear: () => void
}

function PeopleGrid({ args, isFiltered, onClear }: PeopleGridProps) {
  const choose = useChoose()
  const { results, isLoading, hasMore, isLoadingMore, loadMore } = useMemberPages(
    api.people.list,
    args,
    PAGE_SIZE
  )

  if (isLoading) {
    return (
      <div role="status" className="grid grid-cols-2 gap-4">
        <span className="sr-only">Loading people</span>
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="aspect-[3/4] rounded-2xl" />
        ))}
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{isFiltered ? "Nobody fits that filter" : "You've seen everyone"}</EmptyTitle>
          <EmptyDescription>
            {isFiltered
              ? "Try a wider age range, another state or another country."
              : "New people appear here as they join. Communities are a good place to meet meanwhile."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {isFiltered ? (
            <Button type="button" variant="outline" onClick={onClear}>Clear filter</Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/group">See communities</Link>
            </Button>
          )}
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className={cn("flex flex-col gap-4", revealClassName)}>
      <ul className="grid grid-cols-2 gap-4">
        {results.map((person) => (
          <li key={person.userId}>
            <PersonTile person={person} className="aspect-[3/4]" sizes="(max-width: 448px) 50vw, 208px">
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label={`Pass on ${person.name}`}
                onClick={() => choose(person, "pass")}
              >
                <X />
              </Button>
              <Button
                type="button"
                size="icon"
                aria-label={`Like ${person.name}`}
                onClick={() => choose(person, "like")}
              >
                <Heart />
              </Button>
            </PersonTile>
          </li>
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
