"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useCompletePasswordRecovery } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { NewPasswordFields } from "@/components/auth/NewPasswordFields"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Button } from "@/components/ui/button"
import { newPasswordSchema, type NewPasswordFormValues } from "@/lib/auth-schemas"
import { authErrorMessage } from "@/lib/error-message"

interface NewPasswordStepProps {
  /** Already checked, but it can still expire while someone types. */
  code: string
  onSaved: () => void
  onStartAgain: () => void
}

export function NewPasswordStep({ code, onSaved, onStartAgain }: NewPasswordStepProps) {
  const router = useRouter()
  const state = useCompletePasswordRecovery(api.passwordReset, { emailCode: code })
  const isDone = state.status === "complete"
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordFormValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  })

  useEffect(() => {
    if (!isDone) return
    onSaved()
    router.replace("/dashboard")
  }, [isDone, onSaved, router])

  if (state.status === "error") {
    return (
      <div role="alert" className="flex flex-col gap-8">
        <StepHeading title="Your code ran out" description="Codes work for 10 minutes. Your password hasn't changed." />
        <Button type="button" variant="brand" size="xl" className="w-full" onClick={onStartAgain}>
          Send a new code
        </Button>
      </div>
    )
  }
  if (isDone) {
    return (
      <div role="status">
        <StepHeading title="Password changed" description="Logging you in…" />
      </div>
    )
  }

  const onSubmit = async ({ password }: NewPasswordFormValues) => {
    if (state.status !== "ready") return
    const result = await state.completePasswordRecovery({ newPassword: password })
    if (result.status === "complete") return
    setError("password", { message: authErrorMessage(result.userError) })
  }

  return (
    <>
      <StepHeading title="Choose a new password" description="You'll be logged out on your other devices." />
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <NewPasswordFields
          password={register("password")}
          confirmPassword={register("confirmPassword")}
          errors={errors}
        />
        <Button
          type="submit"
          disabled={isSubmitting || state.status !== "ready"}
          variant="brand"
          size="xl"
          className="mt-2 w-full"
        >
          {isSubmitting ? "Saving…" : "Save and log in"}
        </Button>
      </form>
    </>
  )
}
