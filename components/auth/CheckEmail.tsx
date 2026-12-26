"use client"

import { useState, type ReactNode } from "react"
import { MailCheck } from "lucide-react"
import { LocalEmail } from "@/components/auth/LocalEmail"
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
      <LocalEmail email={email} />
    </div>
  )
}
