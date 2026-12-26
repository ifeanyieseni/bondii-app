import type { ReactNode } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"

interface AuthMessageProps {
  title: string
  children: ReactNode
  action?: { label: string; href: string }
}

/** A full-page notice, such as an email link that has expired. */
export function AuthMessage({ title, children, action }: AuthMessageProps) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 px-6 text-center text-white">
      <div role="status">
        <StepHeading title={title} description={children} />
      </div>
      {action && (
        <Button asChild variant="brand" size="xl" className="w-full">
          <Link href={action.href}>{action.label}</Link>
        </Button>
      )}
    </main>
  )
}
