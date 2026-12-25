"use client"

import { useState, type ReactNode } from "react"
import { useQuery } from "convex/react"
import { MailCheck } from "lucide-react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { revealClassName } from "@/lib/motion"
import { cn } from "@/lib/utils"

interface CheckEmailProps {
  title: string
  message: ReactNode
  email: string
  /** Sends the email again. Resolves to an error message, or null if it went. */
  onResend: () => Promise<string | null>
}

export function CheckEmail({ title, message, email, onResend }: CheckEmailProps) {
  const [isSending, setIsSending] = useState(false)
  const [status, setStatus] = useState("")

  const handleResend = async () => {
    setIsSending(true)
    setStatus("")
    setStatus((await onResend()) ?? "Sent. Use the newest email, the older link no longer works")
    setIsSending(false)
  }

  return (
    <div className={cn("flex flex-1 flex-col items-center gap-6 pt-8 text-center", revealClassName)}>
      <MailCheck aria-hidden className="size-12 text-brand-gold" />
      <StepHeading title={title} description={message} />
      <Button type="button" variant="link" disabled={isSending} onClick={handleResend}>
        {isSending ? "Sending…" : "Didn't get it? Send it again"}
      </Button>
      <div role="status">
        {status && <p className={cn("text-sm text-white/80", revealClassName)}>{status}</p>}
      </div>
      <LocalEmailLink email={email} />
    </div>
  )
}

/** On a developer's machine no email is sent, so the link is shown here instead. */
function LocalEmailLink({ email }: { email: string }) {
  const link = useQuery(api.localEmails.latestLink, { to: email })
  if (!link) return null
  return (
    <p className="border-t border-white/10 pt-6 text-xs text-white/60">
      Testing on this computer: no email was sent.{" "}
      <a href={link} className="text-brand-gold underline underline-offset-2">
        Open the link from the email
      </a>
    </p>
  )
}
