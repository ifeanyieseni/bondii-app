"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { REGEXP_ONLY_DIGITS } from "input-otp"
import { useCompleteSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { LocalEmail } from "@/components/auth/LocalEmail"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { codeErrorMessage } from "@/lib/error-message"

const LENGTH = 6

interface CodeStepProps {
  email: string
  /** Sends a new code. Resolves to an error message, or null if it went. */
  onResend: () => Promise<string | null>
  onConfirmed: () => void
}

export function CodeStep({ email, onResend, onConfirmed }: CodeStepProps) {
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
        description={
          <>
            We sent 6 digits to <span className="break-words text-white">{email}</span>. If you
            don&apos;t see them, look in your spam folder.
          </>
        }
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
          containerClassName="justify-center"
        >
          <InputOTPGroup>
            {Array.from({ length: LENGTH }, (_, index) => (
              <InputOTPSlot key={index} index={index} aria-invalid={!!error} />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && <FieldError className="text-center">{error}</FieldError>}
        <p role="status" className="text-center text-sm text-white/80">
          {isChecking ? "Checking your code…" : status}
        </p>
      </Field>
      {isChecking && <CheckCode code={code} onWrong={handleWrong} onConfirmed={onConfirmed} />}

      <Button type="button" variant="link" disabled={isSending || isChecking} onClick={handleResend}>
        {isSending ? "Sending…" : "Didn't get it? Send a new code"}
      </Button>
      <LocalEmail email={email} />
    </div>
  )
}

interface CheckCodeProps {
  code: string
  onWrong: (message: string) => void
  onConfirmed: () => void
}

/** The library checks a code once, when this appears. A right one also logs in. */
function CheckCode({ code, onWrong, onConfirmed }: CheckCodeProps) {
  const router = useRouter()
  const state = useCompleteSignUpWithEmailPassword(api.signUp, { emailCode: code })
  const isReported = useRef(false)

  useEffect(() => {
    if (state.status === "loading" || isReported.current) return
    isReported.current = true
    if (state.status === "error") {
      onWrong(codeErrorMessage(state.userError))
    } else {
      onConfirmed()
      router.replace("/welcome")
    }
  }, [state, onWrong, onConfirmed, router])

  return null
}
