"use client"

import { Heart, MessageSquare, X } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import { useChoose } from "@/components/people/ChoiceProvider"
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
import { useMemberPages } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10
const TABS = [
  { id: "received", label: "Likes you" },
  { id: "sent", label: "You like" },
] as const
type Direction = (typeof TABS)[number]["id"]

export function LovedScreen() {
  const [direction, setDirection] = useState<Direction>("received")
  return (
    <main className="flex flex-col gap-4 px-6 pt-4 pb-32 text-foreground">
      <div role="group" aria-label="Which likes to show" className="flex gap-2">
        {TABS.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant={tab.id === direction ? "default" : "outline"}
            aria-pressed={tab.id === direction}
            onClick={() => setDirection(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>
      <LikeList key={direction} direction={direction} />
    </main>
  )
}

function LikeList({ direction }: { direction: Direction }) {
  const choose = useChoose()
  const { results, isLoading, hasMore, isLoadingMore, loadMore } = useMemberPages(
    api.people.likes,
    { direction },
    PAGE_SIZE
  )
  const isReceived = direction === "received"

  if (isLoading) {
    return (
      <div role="status">
        <span className="sr-only">Loading likes</span>
        <Skeleton className="aspect-[4/5] rounded-2xl" />
      </div>
    )
  }

  if (results.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>{isReceived ? "No likes yet" : "You haven't liked anyone yet"}</EmptyTitle>
          <EmptyDescription>
            When you and someone else like each other, you can start chatting.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/explore">Meet people</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className={cn("flex flex-col gap-4", revealClassName)}>
      <ul className="flex flex-col gap-4">
        {results.map((person) => (
          <li key={person.userId}>
            <PersonTile person={person} className="aspect-[4/5]" sizes="(max-width: 448px) 100vw, 400px">
              {person.roomId === null && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-lg"
                  aria-label={isReceived ? `Pass on ${person.name}` : `Take back your like for ${person.name}`}
                  onClick={() => choose(person, isReceived ? "pass" : "none")}
                >
                  <X />
                </Button>
              )}
              {person.roomId === null && isReceived && (
                <Button
                  type="button"
                  size="icon-lg"
                  aria-label={`Like ${person.name} back`}
                  onClick={() => choose(person, "like")}
                >
                  <Heart />
                </Button>
              )}
              {person.roomId !== null && (
                <Button asChild size="icon-lg">
                  <Link href={`/chats/${person.roomId}`} aria-label={`Chat with ${person.name}`}>
                    <MessageSquare />
                  </Link>
                </Button>
              )}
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
