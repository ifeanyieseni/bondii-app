import type { Metadata } from "next"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"

export const metadata: Metadata = { title: "Page not found | Bondii" }

export default function NotFound() {
  return (
    <main className="flex min-h-svh bg-black text-foreground">
      <Empty>
        <EmptyHeader>
          <EmptyTitle>This page doesn&apos;t exist</EmptyTitle>
          <EmptyDescription>The link may be old or have a mistake in it.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {/* Signed-in members are sent on to their home page. */}
          <Button asChild variant="outline">
            <Link href="/">Go to Bondii</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  )
}
