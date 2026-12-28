"use client"

import Link from "next/link"
import type { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDay } from "@/lib/format-outing"
import { useDismissed } from "@/lib/use-dismissed"

const DAYS_HIDDEN = 365

interface SafetyNoteProps {
  roomId: Id<"rooms">
  name: string
  /** When phone numbers and voice notes open in this chat. Null once they are. */
  numbersOpenAt: number | null
}

/** Sits at the top of a private chat until you have read it. */
export function SafetyNote({ roomId, name, numbersOpenAt }: SafetyNoteProps) {
  const [isDismissed, dismiss] = useDismissed(`safety-${roomId}`, DAYS_HIDDEN)
  if (isDismissed) return null

  return (
    <div className="px-6 pb-2">
      <Card size="sm">
        <CardHeader>
          <CardTitle>Get to know {name} safely</CardTitle>
          <CardDescription>
            Never send money. Meet in a public place first.
            {numbersOpenAt !== null &&
              ` To give you both time, phone numbers and voice notes open on ${formatDay(numbersOpenAt)}.`}
          </CardDescription>
        </CardHeader>
        <CardFooter className="gap-2">
          <Button type="button" size="sm" onClick={dismiss}>Got it</Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/guidelines#meeting">Safety tips</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
