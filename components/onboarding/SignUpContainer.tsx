"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { CheckEmail } from "@/components/auth/CheckEmail"
import { SignUpLayout } from "@/components/onboarding/SignUpLayout"
import { AccountStep } from "@/components/onboarding/steps/AccountStep"
import { accountSchema, type AccountFormValues } from "@/lib/auth-schemas"
import { authErrorMessage } from "@/lib/error-message"
import { TOTAL_STEPS } from "@/lib/onboarding-steps"

/** Makes the account. The profile questions come after the email is confirmed. */
export function SignUpContainer({ isReturning }: { isReturning: boolean }) {
  const router = useRouter()
  const { signUp } = useSignUpWithEmailPassword(api.auth)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  })

  const sendLink = async () => {
    const { password } = form.getValues()
    const email = form.getValues("email").trim()
    const result = await signUp({ email, password })
    if (result.success) {
      setSentTo(email)
      return null
    }
    const message = authErrorMessage(result.userError)
    if (sentTo === null) {
      const { error } = result.userError
      if (error.startsWith("PASSWORD_")) form.setError("password", { message })
      else if (error === "OTHER_ERROR" || error === "RATE_LIMITED") form.setError("root", { message })
      else form.setError("email", { message })
    }
    return message
  }

  return (
    <SignUpLayout
      currentStep={sentTo === null ? 1 : 2}
      totalSteps={TOTAL_STEPS}
      onBack={() => (sentTo === null ? router.push("/") : setSentTo(null))}
    >
      {sentTo === null ? (
        <AccountStep form={form} onNext={sendLink} isReturning={isReturning} />
      ) : (
        <CheckEmail
          title="Confirm your email"
          message={
            <>
              We sent a link to <span className="break-words text-white">{sentTo}</span>. Open it in
              this browser within an hour to continue.
            </>
          }
          email={sentTo}
          onResend={sendLink}
        />
      )}
    </SignUpLayout>
  )
}
