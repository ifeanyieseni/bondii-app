"use client"

import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { JoinButton } from "@/components/communities/JoinButton"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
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
import { formatMembers } from "@/lib/format-chat"
import { inlineLinkClassName } from "@/lib/form-styles"
import { revealClassName } from "@/lib/motion"
import { useMemberQuery } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

type Community = FunctionReturnType<typeof api.communities.list>[number]

export function CommunityList() {
  const communities = useMemberQuery(api.communities.list, {})

  if (communities === undefined) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <span className="sr-only">Loading communities</span>
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-40 rounded-2xl" />
        ))}
      </div>
    )
  }

  if (communities.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No communities yet</EmptyTitle>
          <EmptyDescription>The first ones are on the way. You can still meet people.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/explore">Meet people</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  const joined = communities.filter((community) => community.isMember)
  const others = communities.filter((community) => !community.isMember)

  return (
    <div className={cn("flex flex-col gap-8", revealClassName)}>
      {joined.length > 0 && <Section title="Your communities" communities={joined} />}
      {others.length > 0 && <Section title="Join a community" communities={others} />}
      <p className="text-center text-xs text-muted-foreground">
        What people share in a community stays there.{" "}
        <Link href="/guidelines" className={inlineLinkClassName}>Community guidelines</Link>
      </p>
    </div>
  )
}

function Section({ title, communities }: { title: string; communities: Community[] }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-semibold tracking-tight">{title}</h2>
      <ul className="flex flex-col gap-4">
        {communities.map((community) => (
          <li key={community._id}>
            <Card size="sm">
              <CardHeader>
                <CardTitle className="break-words">
                  <Link
                    href={`/communities/${community._id}`}
                    className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-gold"
                  >
                    {community.name}
                  </Link>
                </CardTitle>
                <CardAction>
                  <Badge variant="outline">{community.topic}</Badge>
                </CardAction>
              </CardHeader>
              <CardContent>
                <p className="break-words text-muted-foreground">{community.description}</p>
              </CardContent>
              <CardFooter className="justify-between gap-4">
                <span className="text-xs text-muted-foreground tabular-nums">
                  {formatMembers(community.memberCount)}
                </span>
                <JoinButton community={community} size="sm" />
              </CardFooter>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
