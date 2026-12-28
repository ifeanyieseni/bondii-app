"use client"

import { useConvexAuth, useQuery } from "convex/react"
import Image from "next/image"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { OutingFacts } from "@/components/outings/OutingFacts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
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
import { cn } from "@/lib/utils"
import { formatPrice, formatSpots } from "@/lib/format-outing"

export function OutingDetails({ id }: { id: string }) {
  const { isAuthenticated } = useConvexAuth()
  const outing = useQuery(api.outings.get, isAuthenticated ? { id } : "skip")

  if (outing === undefined) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <span className="sr-only">Loading this outing</span>
        <Skeleton className="aspect-video w-full" />
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-24 w-full" />
      </div>
    )
  }

  if (outing === null) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>This outing isn&apos;t available</EmptyTitle>
          <EmptyDescription>It may have started already, or the link is wrong.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/group?show=outings">See all outings</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className={cn("flex flex-col gap-4", revealClassName)}>
      <Card>
        {outing.imageUrl && (
          <Image
            src={outing.imageUrl}
            alt=""
            width={800}
            height={450}
            sizes="(max-width: 448px) 100vw, 448px"
            className="aspect-video w-full object-cover"
            priority
          />
        )}
        <CardHeader>
          <CardTitle className="break-words"><h1>{outing.title}</h1></CardTitle>
          <CardAction>
            <Badge variant="secondary">{outing.category}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="break-words whitespace-pre-line">{outing.description}</p>
          <OutingFacts outing={outing} />
          <p className="text-xs text-muted-foreground">
            Times are Lagos time. We share the exact meeting point only with people who have booked.
          </p>
        </CardContent>
        <CardFooter className="justify-between gap-4">
          <span className="font-semibold tabular-nums">{formatPrice(outing.priceKobo)}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatSpots(outing.spotsLeft)}
          </span>
        </CardFooter>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Booking opens soon</CardTitle>
          <CardDescription>
            You can&apos;t reserve a space yet. Read{" "}
            <Link href="/guidelines" className="underline underline-offset-4">
              how to stay safe when you meet
            </Link>{" "}
            while you wait.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}
