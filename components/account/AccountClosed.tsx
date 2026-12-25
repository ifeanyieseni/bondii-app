"use client"

import { useAuthActions } from "@convex-dev/auth/react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"

/** All that someone sees once their account has been closed. */
export function AccountClosed() {
  const { signOut } = useAuthActions()

  const handleSignOut = async () => {
    try {
      await signOut()
    } finally {
      // A full page load, so nothing from the closed account stays on screen.
      window.location.replace("/login")
    }
  }

  return (
    <main className="flex min-h-svh bg-black text-foreground">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Your account is closed</EmptyTitle>
          <EmptyDescription>
            It broke our community guidelines. Other members can&apos;t see your profile or messages,
            and you can&apos;t join again with this email.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/guidelines">Community guidelines</Link>
          </Button>
          <Button type="button" variant="ghost" onClick={handleSignOut}>Sign out</Button>
        </EmptyContent>
      </Empty>
    </main>
  )
}
