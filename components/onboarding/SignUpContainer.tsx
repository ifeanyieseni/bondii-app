"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { CodeStep } from "@/components/auth/CodeStep"
import { SignUpLayout } from "@/components/onboarding/SignUpLayout"
import { AccountStep } from "@/components/onboarding/steps/AccountStep"
import { CheckSignUpCode } from "@/components/onboarding/steps/CheckSignUpCode"
import { accountSchema, type AccountFormValues } from "@/lib/auth-schemas"
import { authErrorMessage } from "@/lib/error-message"
import { TOTAL_STEPS } from "@/lib/onboarding-steps"
import { usePendingCode } from "@/lib/pending-code"

/** Makes the account. The profile questions come after the email is confirmed. */
export function SignUpContainer({ isReturning }: { isReturning: boolean }) {
  const router = useRouter()
  const { signUp } = useSignUpWithEmailPassword(api.signUp)
  const [pendingEmail, setPendingEmail] = usePendingCode("signUp")
  // Keeps the code screen up while the right code opens the next page.
  const [confirmedEmail, setConfirmedEmail] = useState<string | null>(null)
  const sentTo = pendingEmail ?? confirmedEmail
  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  })

  const sendCode = async () => {
    const { password } = form.getValues()
    const email = form.getValues("email").trim()
    const result = await signUp({ email, password })
    if (result.success) {
      setPendingEmail(email)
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

  const backToAccount = () => {
    if (sentTo !== null) form.setValue("email", sentTo)
    setPendingEmail(null)
  }

  const resendCode = async () => {
    if (form.getValues("password")) return await sendCode()
    // The page was reloaded, and a password is never kept on the device.
    backToAccount()
    form.setError("password", { message: "Enter your password again and we'll send a new code" })
    return null
  }

  return (
    <SignUpLayout
      currentStep={sentTo === null ? 1 : 2}
      totalSteps={TOTAL_STEPS}
      onBack={() => (sentTo === null ? router.push("/") : backToAccount())}
    >
      {sentTo === null ? (
        <AccountStep form={form} onNext={sendCode} isReturning={isReturning} />
      ) : (
        <CodeStep
          email={sentTo}
          description={
            <>
              We emailed <span className="break-words text-white">{sentTo}</span>. Type the 6 digits
              from that email. If you don&apos;t see it, look in your spam folder.
            </>
          }
          Check={CheckSignUpCode}
          onResend={resendCode}
          onConfirmed={() => {
            setConfirmedEmail(sentTo)
            setPendingEmail(null)
          }}
        />
      )}
    </SignUpLayout>
  )
}
