"use client"

import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { revealClassName } from "@/lib/motion"
import { missingAnswers } from "@/lib/profile-rules"
import { useDismissed } from "@/lib/use-dismissed"
import { useMemberQuery } from "@/lib/use-member-query"

const DAYS_BEFORE_ASKING_AGAIN = 7
const list = new Intl.ListFormat("en-GB")

/** Asks for what sign-up left out. Shows nothing once it is all there. */
export function FinishProfileCard() {
  const profile = useMemberQuery(api.profiles.mine, {})
  const [isDismissed, dismiss] = useDismissed("finish-profile", DAYS_BEFORE_ASKING_AGAIN)
  const missing = profile ? missingAnswers(profile) : []
  if (missing.length === 0 || isDismissed) return null

  return (
    <Card size="sm" className={revealClassName}>
      <CardHeader>
        <CardTitle>Finish your profile</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">
          Add {list.format(missing)}, so people have something to talk to you about.
        </p>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={dismiss}>Not now</Button>
        <Button asChild size="sm">
          <Link href="/profile">Add now</Link>
        </Button>
      </CardFooter>
    </Card>
  )
}
