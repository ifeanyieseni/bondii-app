"use client"

import { Flame, MapPin } from "lucide-react"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { PausedNotice } from "@/components/account/PauseAccount"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { PersonDeck } from "@/components/home/PersonDeck"
import { ExploreFilter } from "@/components/people/ExploreFilter"
import { FinishProfile } from "@/components/profile/FinishProfile"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs"
import { HeaderTab } from "@/components/dashboard/HeaderTab"
import { isSameFilter, NO_FILTERS, toQuery, usePeopleFilter, type Filters } from "@/lib/people-filter"
import { useMemberPages, useMemberQuery } from "@/lib/use-member-query"
import { useUrlChoice } from "@/lib/use-url-choice"

const PAGE_SIZE = 20
const TABS = ["for-you", "nearby"] as const

export function HomeScreen() {
  const [tab, setTab] = useUrlChoice("tab", TABS)
  const { filters, setFilters } = usePeopleFilter()
  const me = useMemberQuery(api.profiles.mine, {})
  const isNearby = tab === "nearby"
  // Nearby is always your own state, whatever place the filter names.
  const place = me && { country: me.country, region: me.region }
  const shown = isNearby ? { ...filters, ...place } : filters

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-h-svh gap-0">
      <DashboardHeader
        title="Home"
        tabs={
          <TabsList>
            <HeaderTab value="for-you"><Flame aria-hidden />For you</HeaderTab>
            <HeaderTab value="nearby"><MapPin aria-hidden />Nearby</HeaderTab>
          </TabsList>
        }
        action={<ExploreFilter filters={filters} onChange={setFilters} hasPlace={!isNearby} />}
      />
      <main className="flex flex-1 flex-col gap-4 px-6 pb-28 text-foreground">
        <FinishProfile />
        <TabsContent value={tab} className="flex flex-col">
          {me === undefined ? (
            <DeckSkeleton />
          ) : me.isPaused ? (
            <PausedNotice />
          ) : (
            <People
              key={`${tab} ${JSON.stringify(toQuery(shown))}`} // Another tab or filter starts from the first card
              filters={shown}
              myInterests={me.interests}
              nearbyState={isNearby ? me.region : null}
              isFiltered={!isSameFilter(shown, { ...NO_FILTERS, ...(isNearby && place) })}
              onClear={() => setFilters(NO_FILTERS)}
              onSeeEveryone={() => setTab("for-you")}
            />
          )}
        </TabsContent>
      </main>
    </Tabs>
  )
}

interface PeopleProps {
  filters: Filters
  myInterests: string[]
  /** Your state, on the Nearby tab. */
  nearbyState: string | null
  isFiltered: boolean
  onClear: () => void
  onSeeEveryone: () => void
}

function People({ filters, myInterests, nearbyState, isFiltered, onClear, onSeeEveryone }: PeopleProps) {
  const { results, isLoading, hasMore, isLoadingMore, loadMore } = useMemberPages(
    api.people.list,
    { ...toQuery(filters), forYou: nearbyState === null },
    PAGE_SIZE
  )

  if (isLoading) return <DeckSkeleton />

  if (results.length > 0) {
    return (
      <PersonDeck
        people={results}
        myInterests={myInterests}
        hasMore={hasMore && !isLoadingMore}
        onMore={loadMore}
      />
    )
  }

  if (isFiltered) {
    return (
      <Nobody title="Nobody fits that filter" description="Try a wider age range, or clear the filter.">
        <Button type="button" variant="outline" onClick={onClear}>Clear filter</Button>
      </Nobody>
    )
  }
  if (nearbyState !== null) {
    return (
      <Nobody
        title={`Nobody new in ${nearbyState}`}
        description="You've seen everyone in your state. New people appear here as they join."
      >
        <Button type="button" variant="outline" onClick={onSeeEveryone}>Look further away</Button>
      </Nobody>
    )
  }
  return (
    <Nobody
      title="You've seen everyone"
      description="New people appear here as they join. Communities are a good place to meet meanwhile."
    >
      <Button asChild variant="outline">
        <Link href="/group">See communities</Link>
      </Button>
    </Nobody>
  )
}

interface NobodyProps {
  title: string
  description: string
  children: React.ReactNode
}

function Nobody({ title, description, children }: NobodyProps) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>{children}</EmptyContent>
    </Empty>
  )
}

function DeckSkeleton() {
  return (
    <div role="status" className="flex flex-1 flex-col gap-4">
      <span className="sr-only">Loading people</span>
      <Skeleton className="max-h-160 min-h-64 flex-1 rounded-2xl" />
      <div className="flex justify-center gap-6">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="size-14 rounded-full" />
        ))}
      </div>
    </div>
  )
}
