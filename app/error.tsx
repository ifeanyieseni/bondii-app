"use client"

import { ConvexError } from "convex/values"
import { startTransition, useEffect } from "react"
import { useRouter } from "next/navigation"
import { AccountClosed } from "@/components/account/AccountClosed"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { ACCOUNT_CLOSED } from "@/lib/account"

/** Shown when a page can't load, for example while the server is unreachable. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter()

  useEffect(() => {
    console.error(error)
  }, [error])

  // Asks the server again too, because the failure may have happened there.
  const handleRetry = () => {
    startTransition(() => {
      router.refresh()
      reset()
    })
  }

  // Someone's account can close while they are using it.
  if (error instanceof ConvexError && error.data === ACCOUNT_CLOSED) return <AccountClosed />

  return (
    <main className="flex min-h-svh bg-black text-foreground">
      <Empty role="alert">
        <EmptyHeader>
          <EmptyTitle>We couldn&apos;t load this page</EmptyTitle>
          <EmptyDescription>Check your connection, then try again.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button type="button" variant="outline" onClick={handleRetry}>Try again</Button>
        </EmptyContent>
      </Empty>
    </main>
  )
}
