"use client"

import { Heart, X } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { api } from "@/convex/_generated/api"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { useChoose } from "@/components/people/ChoiceProvider"
import { ExploreFilter, NO_FILTERS, OLDEST, type Filters } from "@/components/people/ExploreFilter"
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
import { STATES_BY_COUNTRY } from "@/lib/locations"
import { revealClassName } from "@/lib/motion"
import { MINIMUM_AGE } from "@/lib/profile-rules"
import { useMemberPages } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 20

const ageFrom = (value: string | null, fallback: number) => {
  const age = Number(value)
  return Number.isInteger(age) && age >= MINIMUM_AGE && age <= OLDEST ? age : fallback
}

export function ExploreScreen() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const country = params.get("country") ?? ""
  const region = params.get("state") ?? ""
  // Kept in the address, so coming back from a profile keeps the filter.
  const filters: Filters = {
    gender: params.get("show") ?? "",
    country,
    region: STATES_BY_COUNTRY[country]?.includes(region) ? region : "",
    ages: [ageFrom(params.get("from"), MINIMUM_AGE), ageFrom(params.get("to"), OLDEST)],
  }
  const [minAge, maxAge] = filters.ages
  const handleFilter = ({ gender, country, region, ages }: Filters) => {
    const next = new URLSearchParams()
    if (gender) next.set("show", gender)
    if (country) next.set("country", country)
    if (region) next.set("state", region)
    if (ages[0] !== MINIMUM_AGE) next.set("from", String(ages[0]))
    if (ages[1] !== OLDEST) next.set("to", String(ages[1]))
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false })
  }

  return (
    <div className="flex flex-col">
      <DashboardHeader
        title="Explore"
        action={<ExploreFilter filters={filters} onChange={handleFilter} />}
      />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <PeopleGrid
          key={params.toString()} // A new filter starts from the first page again
          isFiltered={params.size > 0}
          onClear={() => handleFilter(NO_FILTERS)}
          args={{
            gender: filters.gender || undefined,
            country: filters.country || undefined,
            region: filters.region || undefined,
            minAge,
            maxAge: maxAge === OLDEST ? undefined : maxAge,
          }}
        />
      </main>
    </div>
  )
}

interface PeopleGridProps {
  args: { gender?: string; country?: string; region?: string; minAge: number; maxAge?: number }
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
              <Link href="/dashboard">See communities</Link>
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
