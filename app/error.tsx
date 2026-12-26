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
import { ACCOUNT_CLOSED, SIGNED_OUT } from "@/lib/account"

/** Shown when a page can't load, for example while the server is unreachable. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter()

  const isSignedOut = error instanceof ConvexError && error.data === SIGNED_OUT

  useEffect(() => {
    if (isSignedOut) window.location.replace("/login")
    else console.error(error)
  }, [error, isSignedOut])

  // Asks the server again too, because the failure may have happened there.
  const handleRetry = () => {
    startTransition(() => {
      router.refresh()
      reset()
    })
  }

  // Someone's account can close while they are using it.
  if (error instanceof ConvexError && error.data === ACCOUNT_CLOSED) return <AccountClosed />
  // They were signed out, or deleted the account, while a page was open.
  if (isSignedOut) return <main className="min-h-svh bg-black" />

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
