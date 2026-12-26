"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useCompletePasswordRecovery } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { AuthMessage } from "@/components/auth/AuthMessage"
import { NewPasswordFields } from "@/components/auth/NewPasswordFields"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Button } from "@/components/ui/button"
import { newPasswordSchema, type NewPasswordFormValues } from "@/lib/auth-schemas"
import { authErrorMessage } from "@/lib/error-message"

export function ResetPassword({ emailCode }: { emailCode: string }) {
  const router = useRouter()
  const state = useCompletePasswordRecovery(api.auth, { emailCode })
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
    if (isDone) router.replace("/dashboard")
  }, [isDone, router])

  if (state.status === "error") {
    return (
      <AuthMessage
        title="We couldn't open this link"
        action={{ label: "Get a new link", href: "/forgot-password" }}
      >
        {authErrorMessage(state.userError)}.
      </AuthMessage>
    )
  }
  if (state.status !== "ready") {
    return (
      <AuthMessage title={isDone ? "Password changed" : "Checking your link"}>
        This only takes a moment.
      </AuthMessage>
    )
  }

  const onSubmit = async ({ password }: NewPasswordFormValues) => {
    const result = await state.completePasswordRecovery({ newPassword: password })
    if (result.status === "complete") return
    setError("password", { message: authErrorMessage(result.userError) })
  }

  return (
    <main className="flex min-h-svh flex-col gap-8 px-6 pt-16 pb-16 text-white">
      <StepHeading title="Choose a new password" />
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <NewPasswordFields
          password={register("password")}
          confirmPassword={register("confirmPassword")}
          errors={errors}
        />
        <Button type="submit" disabled={isSubmitting} variant="brand" size="xl" className="mt-2 w-full">
          {isSubmitting ? "Saving…" : "Save and log in"}
        </Button>
      </form>
    </main>
  )
}
