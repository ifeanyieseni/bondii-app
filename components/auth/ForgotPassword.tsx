"use client"

import { useCallback, useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { ChevronLeft } from "lucide-react"
import { useStartPasswordRecovery } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { CheckResetCode } from "@/components/auth/CheckResetCode"
import { CodeStep } from "@/components/auth/CodeStep"
import { NewPasswordStep } from "@/components/auth/NewPasswordStep"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "@/lib/auth-schemas"
import { authErrorMessage } from "@/lib/error-message"
import { formInputClassName, formLabelClassName } from "@/lib/form-styles"
import { usePendingCode } from "@/lib/pending-code"

/** Email, then the 6-digit code, then the new password. */
export function ForgotPassword() {
  const router = useRouter()
  const { startPasswordRecovery } = useStartPasswordRecovery(api.passwordReset)
  const [sentTo, setSentTo] = usePendingCode("reset")
  const [code, setCode] = useState<string | null>(null) // Only once it is known to be right
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })

  /** Resolves to an error message, or null if it went. */
  const sendCode = async (email: string) => {
    const result = await startPasswordRecovery({ email })
    if (result.success) {
      setSentTo(email)
      return null
    }
    // The server never says that an address has no account, so this can't happen.
    if (result.userError.error === "EMAIL_NOT_FOUND") return null
    return authErrorMessage(result.userError)
  }

  const onSubmit = async ({ email }: ForgotPasswordFormValues) => {
    const message = await sendCode(email)
    if (message !== null) setError("email", { message })
  }

  const startAgain = () => {
    if (sentTo !== null) setValue("email", sentTo)
    setCode(null)
    setSentTo(null)
  }

  const forgetEmail = useCallback(() => setSentTo(null), [setSentTo])

  const isFirstStep = sentTo === null && code === null

  return (
    <main className="flex min-h-svh flex-col gap-8 px-6 pt-safe-6 pb-16 text-white">
      <Button
        type="button"
        variant="secondary"
        size="icon-lg"
        aria-label="Go back"
        onClick={() => (isFirstStep ? router.push("/login") : startAgain())}
      >
        <ChevronLeft className="size-6" />
      </Button>
      {code !== null ? (
        <NewPasswordStep code={code} onSaved={forgetEmail} onStartAgain={startAgain} />
      ) : sentTo !== null ? (
        <CodeStep
          email={sentTo}
          description={
            <>
              If <span className="break-words text-white">{sentTo}</span> has an account, we sent it
              6 digits. If you don&apos;t see them, look in your spam folder.
            </>
          }
          Check={CheckResetCode}
          onResend={() => sendCode(sentTo)}
          onConfirmed={setCode}
        />
      ) : (
        <>
          <StepHeading
            title="Reset your password"
            description="We'll email you a 6-digit code to choose a new one."
          />
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="email" className={formLabelClassName}>Email</FieldLabel>
              <FieldContent>
                <Input
                  {...register("email")}
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="Enter your email address"
                  aria-invalid={!!errors.email}
                  className={formInputClassName}
                />
                <FieldError errors={[errors.email]} />
              </FieldContent>
            </Field>
            <Button type="submit" disabled={isSubmitting} variant="brand" size="xl" className="mt-2 w-full">
              {isSubmitting ? "Sending…" : "Send the code"}
            </Button>
          </form>
        </>
      )}
    </main>
  )
}
