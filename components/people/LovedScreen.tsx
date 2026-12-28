"use client"

import { Heart, MessageSquare, RotateCcw, X } from "lucide-react"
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
import { usePremiumEnd } from "@/lib/use-premium"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 10
const TABS = [
  { id: "received", label: "Likes you" },
  { id: "sent", label: "You like" },
  { id: "passed", label: "You passed" }, // With Premium
] as const
type Direction = (typeof TABS)[number]["id"]

const EMPTY: Record<Direction, { title: string; description: string }> = {
  received: {
    title: "No likes yet",
    description: "When you and someone else like each other, you can start chatting.",
  },
  sent: {
    title: "You haven't liked anyone yet",
    description: "When you and someone else like each other, you can start chatting.",
  },
  passed: {
    title: "Nobody here",
    description: "Anyone you pass on shows up here, in case you change your mind.",
  },
}

export function LovedScreen() {
  const [direction, setDirection] = useState<Direction>("received")
  const isLocked = usePremiumEnd() === null && direction === "passed"
  return (
    <main className="flex flex-col gap-4 px-6 pt-4 pb-32 text-foreground">
      <div role="group" aria-label="Which likes to show" className="flex flex-wrap gap-2">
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
      {isLocked ? <PassedOffer /> : <LikeList key={direction} direction={direction} />}
    </main>
  )
}

/** What the first button on a photo does. */
const firstAction: Record<Direction, (name: string) => string> = {
  received: (name) => `Pass on ${name}`,
  sent: (name) => `Take back your like for ${name}`,
  passed: (name) => `Bring ${name} back`,
}

function PassedOffer() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Changed your mind about someone?</EmptyTitle>
        <EmptyDescription>
          With Premium you see everyone you passed on, and can bring them back. They are never told.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link href="/premium">See Premium</Link>
        </Button>
      </EmptyContent>
    </Empty>
  )
}

function LikeList({ direction }: { direction: Direction }) {
  const choose = useChoose()
  const { results, isLoading, hasMore, isLoadingMore, loadMore } = useMemberPages(
    api.people.likes,
    { direction },
    PAGE_SIZE
  )
  const isPassed = direction === "passed"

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
          <EmptyTitle>{EMPTY[direction].title}</EmptyTitle>
          <EmptyDescription>{EMPTY[direction].description}</EmptyDescription>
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
      {isPassed && (
        <p className="text-sm text-muted-foreground">
          Bring someone back and they show up on Home again. They are never told.
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {results.map((person) => (
          <li key={person.userId}>
            <PersonTile person={person} className="aspect-[4/5]" sizes="(max-width: 448px) 100vw, 400px">
              {person.roomId === null && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-lg"
                  aria-label={firstAction[direction](person.name)}
                  onClick={() => choose(person, direction === "received" ? "pass" : "none")}
                >
                  {isPassed ? <RotateCcw /> : <X />}
                </Button>
              )}
              {person.roomId === null && direction !== "sent" && (
                <Button
                  type="button"
                  size="icon-lg"
                  aria-label={isPassed ? `Like ${person.name}` : `Like ${person.name} back`}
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
