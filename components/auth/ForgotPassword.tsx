"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useStartPasswordRecovery } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { CheckEmail } from "@/components/auth/CheckEmail"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { BackButton } from "@/components/navigation/BackButton"
import { Button } from "@/components/ui/button"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "@/lib/auth-schemas"
import { authErrorMessage } from "@/lib/error-message"
import { formInputClassName, formLabelClassName } from "@/lib/form-styles"

export function ForgotPassword() {
  const { startPasswordRecovery } = useStartPasswordRecovery(api.auth)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })

  const sendLink = async () => {
    const email = getValues("email").trim()
    const result = await startPasswordRecovery({ email })
    // An unknown address gets the same screen, so this page doesn't tell a
    // stranger who has a Bondii account.
    if (result.success || result.userError.error === "EMAIL_NOT_FOUND") {
      setSentTo(email)
      return null
    }
    const message = authErrorMessage(result.userError)
    setError("email", { message })
    return message
  }

  return (
    <main className="flex min-h-svh flex-col gap-8 px-6 pt-safe-6 pb-16 text-white">
      <BackButton fallbackHref="/login" />
      {sentTo !== null ? (
        <CheckEmail
          title="Check your email"
          message={
            <>
              If <span className="break-words text-white">{sentTo}</span> has an account, we sent it a
              link. Open it in this browser within 10 minutes.
            </>
          }
          email={sentTo}
          onResend={sendLink}
        />
      ) : (
        <>
          <StepHeading
            title="Reset your password"
            description="We will email you a link to choose a new one."
          />
          <form noValidate onSubmit={handleSubmit(sendLink)} className="flex flex-col gap-5">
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
              {isSubmitting ? "Sending…" : "Send the link"}
            </Button>
          </form>
        </>
      )}
    </main>
  )
}
