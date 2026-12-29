"use client"

import { Heart, MessageSquare, Pencil, X } from "lucide-react"
import Link from "next/link"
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
import { formatInCommon, inCommon } from "@/lib/people"
import { LOOKING_FOR } from "@/lib/profile-rules"
import { useGoBack } from "@/lib/use-go-back"
import { useMemberQuery } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

export function PersonDetails({ id }: { id: string }) {
  const goBack = useGoBack("/explore")
  const choose = useChoose()
  const person = useMemberQuery(api.people.get, { id })
  const myInterests = useMemberQuery(api.profiles.mine, {})?.interests ?? []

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
            <EmptyDescription>They may have left or be taking a break, or the link is wrong.</EmptyDescription>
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

  const lookingFor = LOOKING_FOR.filter(({ id }) => person.lookingFor.includes(id))
    .map(({ label }) => label)
    .join(", ")
  const shared = person.isMe ? null : formatInCommon(inCommon(person.interests, myInterests).length)
  const lists = [
    { title: "Interests", items: person.interests },
    { title: "Usually free", items: person.availability },
    { title: "Hangout ideas", items: person.hangoutIdeas },
    { title: "Safety and vibe", items: person.vibe },
  ]
  const handlePass = async () => {
    await choose(person, "pass")
    goBack()
  }

  return (
    <main className={cn("flex min-h-svh flex-col gap-6 px-6 pt-safe-4 text-foreground", revealClassName)}>
      <div className="flex items-center justify-between gap-4">
        <BackButton fallbackHref="/explore" />
        <h1 className="min-w-0 truncate font-semibold">
          {person.isMe ? "Your profile" : `${person.name}'s profile`}
        </h1>
        {person.isMe ? <span className="size-10" /> : <PersonMenu person={person} />}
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

      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-h2 break-words">{person.name}, {person.age}</h2>
          {person.occupation && (
            <p className="text-sm break-words text-muted-foreground">{person.occupation}</p>
          )}
          <p className="text-sm break-words text-muted-foreground">{person.area}</p>
        </div>
        {shared && <Badge variant="secondary">{shared}</Badge>}
      </div>

      {person.about && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">About me</h2>
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{person.about}</p>
        </section>
      )}

      {lists.map(({ title, items }) => items.length > 0 && (
        <section key={title} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          <ul className="flex flex-wrap gap-2">
            {items.map((item) => (
              <li key={item}>
                <Badge variant="outline">{item}</Badge>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {lookingFor && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">What I&apos;m looking for</h2>
          <p className="text-sm text-muted-foreground">{lookingFor}</p>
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
