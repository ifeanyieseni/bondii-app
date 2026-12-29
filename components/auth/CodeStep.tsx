"use client"

import { useRef, useState, type ComponentType, type ReactNode } from "react"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { LocalEmail } from "@/components/auth/LocalEmail"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

const LENGTH = 6

export interface CheckCodeProps {
  code: string
  onWrong: (message: string) => void
  onConfirmed: (code: string) => void
}

interface CodeStepProps {
  email: string
  description: ReactNode
  /** Appears once all 6 digits are in, checks them and reports back. Shows nothing itself. */
  Check: ComponentType<CheckCodeProps>
  /** Sends a new code. Resolves to an error message, or null if it went. */
  onResend: () => Promise<string | null>
  onConfirmed: (code: string) => void
}

/** The screen for a 6-digit code, for signing up and for a new password. */
export function CodeStep({ email, description, Check, onResend, onConfirmed }: CodeStepProps) {
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState("")
  const [isSending, setIsSending] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const handleWrong = (message: string) => {
    setCode("")
    setError(message)
    input.current?.focus()
  }

  const handleResend = async () => {
    setIsSending(true)
    setStatus("")
    const problem = await onResend()
    setError(problem)
    if (problem === null) {
      setCode("")
      setStatus("Sent. Use the newest code, the older one no longer works")
    }
    setIsSending(false)
  }

  const isChecking = code.length === LENGTH

  return (
    <div className="flex flex-1 flex-col gap-8">
      <StepHeading
        title="Enter your code"
        description={description}
      />

      <Field data-invalid={!!error} className="items-center">
        <FieldLabel htmlFor="code" className="sr-only">6-digit code</FieldLabel>
        <InputOTP
          ref={input}
          id="code"
          maxLength={LENGTH}
          pattern={REGEXP_ONLY_DIGITS}
          pasteTransformer={(text) => text.replace(/\D/g, "")}
          value={code}
          onChange={(value) => {
            setCode(value)
            if (value) setError(null)
          }}
          readOnly={isChecking}
          autoFocus
          aria-invalid={!!error}
          containerClassName="w-full justify-center"
        >
          <InputOTPGroup className="w-full max-w-sm">
            {Array.from({ length: LENGTH }, (_, index) => (
              // As tall as the other sign-up fields, and as wide as the phone allows.
              <InputOTPSlot
                key={index}
                index={index}
                aria-invalid={!!error}
                className="h-14 w-auto flex-1 text-2xl font-medium tabular-nums"
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && <FieldError className="text-center">{error}</FieldError>}
        <p role="status" className="text-center text-sm text-white/80">
          {isChecking ? "Checking your code…" : status}
        </p>
      </Field>
      {isChecking && <Check code={code} onWrong={handleWrong} onConfirmed={onConfirmed} />}

      <Button type="button" variant="link" disabled={isSending || isChecking} onClick={handleResend}>
        {isSending ? "Sending…" : "Didn't get it? Send a new code"}
      </Button>
      <LocalEmail email={email} />
    </div>
  )
}
