"use client"

import { Heart, MessageSquare, Pencil, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { api } from "@/convex/_generated/api"
import { useChoose } from "@/components/people/ChoiceProvider"
import { PersonMenu } from "@/components/people/PersonMenu"
import { PersonPhoto } from "@/components/people/PersonPhoto"
import { BackButton } from "@/components/navigation/BackButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Carousel, CarouselContent, CarouselItem } from "@/components/ui/carousel"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { revealClassName } from "@/lib/motion"
import { LOOKING_FOR } from "@/lib/profile-rules"
import { useMemberQuery } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

export function PersonDetails({ id }: { id: string }) {
  const router = useRouter()
  const choose = useChoose()
  const person = useMemberQuery(api.people.get, { id })

  if (person === undefined) {
    return (
      <main role="status" className="flex flex-col gap-4 px-6 pt-safe-4 pb-4">
        <span className="sr-only">Loading this profile</span>
        <Skeleton className="size-10 rounded-full" />
        <Skeleton className="aspect-[4/5] rounded-2xl" />
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-16" />
      </main>
    )
  }

  if (person === null) {
    return (
      <main className="flex flex-col gap-4 px-6 pt-safe-4 pb-4 text-foreground">
        <BackButton fallbackHref="/explore" />
        <Empty>
          <EmptyHeader>
            <EmptyTitle>This profile isn&apos;t available</EmptyTitle>
            <EmptyDescription>The person may have left, or the link is wrong.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="outline">
              <Link href="/explore">Meet people</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  }

  const lookingFor = LOOKING_FOR.find((item) => item.id === person.lookingFor)?.label
  const handlePass = async () => {
    await choose(person, "pass")
    router.push("/explore")
  }

  return (
    <main className={cn("flex min-h-svh flex-col gap-6 px-6 pt-safe-4 text-foreground", revealClassName)}>
      <div className="flex items-center justify-between gap-4">
        <BackButton fallbackHref="/explore" />
        {!person.isMe && <PersonMenu person={person} />}
      </div>

      {person.isMe && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            This is what other members see. Your surname and birthday stay private.
          </p>
          <Button asChild variant="outline" size="lg">
            <Link href="/profile">
              <Pencil />
              Edit profile
            </Link>
          </Button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {person.photoUrls.length === 0 && (
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl">
            <PersonPhoto url={null} alt="" sizes="400px" />
            <p className="absolute inset-x-4 bottom-4 text-center text-sm text-muted-foreground">
              {person.isMe ? "Your photos are waiting to be approved" : "No photos yet"}
            </p>
          </div>
        )}
        <Carousel aria-label={`${person.name}'s photos`}>
          <CarouselContent>
            {person.photoUrls.map((url, index) => (
              <CarouselItem key={url}>
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl">
                  <PersonPhoto
                    url={url}
                    alt={`${person.name}, photo ${index + 1} of ${person.photoUrls.length}`}
                    sizes="(max-width: 448px) 100vw, 400px"
                  />
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
        {person.photoUrls.length > 1 && (
          <p className="text-center text-xs text-muted-foreground">
            {person.photoUrls.length} photos. Swipe to see more
          </p>
        )}
      </div>

      <div className="flex flex-col gap-0.5">
        <h1 className="text-h2 break-words">{person.name}, {person.age}</h1>
        {person.occupation && (
          <p className="text-sm break-words text-muted-foreground">{person.occupation}</p>
        )}
        <p className="text-sm break-words text-muted-foreground">{person.area}</p>
      </div>

      {lookingFor && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Looking for</h2>
          <p className="text-sm text-muted-foreground">{lookingFor}</p>
        </section>
      )}

      {person.interests.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Interests</h2>
          <ul className="flex flex-wrap gap-2">
            {person.interests.map((interest) => (
              <li key={interest}>
                <Badge variant="outline">{interest}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!person.isMe && (
        <div className="sticky bottom-0 mt-auto flex flex-col gap-3 bg-black pt-4 pb-safe-4">
          {person.likesYou && !person.liked && (
            <p className="text-center text-sm">{person.name} likes you</p>
          )}
          {person.roomId ? (
            <Button asChild variant="brand" size="xl" className="w-full">
              <Link href={`/chats/${person.roomId}`}>
                <MessageSquare />
                Chat
              </Link>
            </Button>
          ) : person.liked ? (
            <>
              <p className="text-center text-sm text-muted-foreground">
                You can chat when {person.name} likes you back.
              </p>
              <Button type="button" variant="outline" size="lg" onClick={() => choose(person, "none")}>
                Take back your like
              </Button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" size="xl" onClick={handlePass}>
                <X />
                Pass
              </Button>
              <Button type="button" variant="brand" size="xl" onClick={() => choose(person, "like")}>
                <Heart />
                Like
              </Button>
            </div>
          )}
        </div>
      )}
    </main>
  )
}
