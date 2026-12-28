"use client"

import { ChevronRight, X } from "lucide-react"
import Link from "next/link"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { revealClassName } from "@/lib/motion"
import { missingAnswers } from "@/lib/profile-rules"
import { useDismissed } from "@/lib/use-dismissed"
import { useMemberQuery } from "@/lib/use-member-query"
import { cn } from "@/lib/utils"

const DAYS_BEFORE_ASKING_AGAIN = 7

/** One line that asks for what sign-up left out. Shows nothing once it is all there. */
export function FinishProfile() {
  const profile = useMemberQuery(api.profiles.mine, {})
  const [isDismissed, dismiss] = useDismissed("finish-profile", DAYS_BEFORE_ASKING_AGAIN)
  const missing = profile ? missingAnswers(profile) : []
  if (missing.length === 0 || isDismissed) return null

  return (
    <div className={cn("flex items-center gap-2", revealClassName)}>
      <Button asChild variant="outline" size="lg" className="min-w-0 flex-1 justify-between">
        <Link href="/profile">
          <span className="truncate">Add {missing[0]}</span>
          <ChevronRight aria-hidden />
        </Link>
      </Button>
      <Button type="button" variant="ghost" size="icon-lg" aria-label="Not now" onClick={dismiss}>
        <X />
      </Button>
    </div>
  )
}
