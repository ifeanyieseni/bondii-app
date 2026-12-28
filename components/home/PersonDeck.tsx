"use client"

import { Heart, User, X } from "lucide-react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useChoose } from "@/components/people/ChoiceProvider"
import { PersonTile, type PersonCard } from "@/components/people/PersonTile"
import { Button } from "@/components/ui/button"
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel"
import { revealClassName } from "@/lib/motion"
import { inCommon } from "@/lib/people"
import { cn } from "@/lib/utils"

/** Asks for more people when this many cards are left. */
const CARDS_LEFT = 3
/** Whose profile was opened, kept in the address so that going back lands on the same card. */
const OPENED = "at"

interface PersonDeckProps {
  people: PersonCard[]
  myInterests: string[]
  hasMore: boolean
  onMore: () => void
}

/** Big cards to swipe through, one person at a time. The buttons answer the card in view. */
export function PersonDeck({ people, myInterests, hasMore, onMore }: PersonDeckProps) {
  const choose = useChoose()
  const pathname = usePathname()
  const params = useSearchParams()
  const [first] = useState(() =>
    Math.max(people.findIndex(({ userId }) => userId === params.get(OPENED)), 0)
  )
  const [carousel, setCarousel] = useState<CarouselApi>()
  const [selected, setSelected] = useState(first)
  // A second tap before the card has gone would otherwise answer the next person.
  const isAnswering = useRef(false)

  useEffect(() => {
    if (!carousel) return
    const update = () => setSelected(carousel.selectedScrollSnap())
    carousel.on("select", update).on("reInit", update)
    return () => {
      carousel.off("select", update).off("reInit", update)
    }
  }, [carousel])

  const isNearEnd = selected >= people.length - CARDS_LEFT
  useEffect(() => {
    if (isNearEnd && hasMore) onMore()
  }, [isNearEnd, hasMore, onMore])

  const person = people[Math.min(selected, people.length - 1)]

  const handleAnswer = async (choice: "like" | "pass") => {
    if (isAnswering.current) return
    isAnswering.current = true
    await choose(person, choice)
    isAnswering.current = false
  }
  const handleOpen = () => {
    const next = new URLSearchParams(params)
    next.set(OPENED, person.userId)
    window.history.replaceState(null, "", `${pathname}?${next}`)
  }

  return (
    <div className={cn("flex flex-1 flex-col gap-4", revealClassName)}>
      {/* Runs to the right edge of the screen, where the next card shows. */}
      <div className="relative -mr-6 max-h-160 min-h-64 flex-1">
        <Carousel
          aria-label="People to meet"
          setApi={setCarousel}
          opts={{ align: "start", containScroll: false, startIndex: first }}
          className="absolute inset-0"
        >
          <CarouselContent className="h-full">
            {people.map((item) => (
              <CarouselItem key={item.userId} className="basis-[calc(100%-2.25rem)]">
                <PersonTile
                  person={item}
                  shared={inCommon(item.interests, myInterests)}
                  onOpen={handleOpen}
                  className="h-full"
                  sizes="(max-width: 448px) 100vw, 400px"
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
      <div className="flex justify-center gap-6">
        <Button
          type="button"
          variant="secondary"
          size="icon-xl"
          aria-label={`Pass on ${person.name}`}
          onClick={() => handleAnswer("pass")}
        >
          <X />
        </Button>
        <Button asChild variant="secondary" size="icon-xl">
          <Link
            href={`/people/${person.userId}`}
            aria-label={`See ${person.name}'s profile`}
            onClick={handleOpen}
          >
            <User />
          </Link>
        </Button>
        <Button
          type="button"
          variant="brand"
          size="icon-xl"
          aria-label={`Like ${person.name}`}
          onClick={() => handleAnswer("like")}
        >
          <Heart />
        </Button>
      </div>
    </div>
  )
}
