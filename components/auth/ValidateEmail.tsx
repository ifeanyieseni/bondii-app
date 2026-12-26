"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useCompleteSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import { AuthMessage } from "@/components/auth/AuthMessage"
import { authErrorMessage } from "@/lib/error-message"

/** For links sent before sign-up used codes. Opening one confirms the address and signs in. */
export function ValidateEmail({ emailCode }: { emailCode: string }) {
  const router = useRouter()
  const state = useCompleteSignUpWithEmailPassword(api.auth, { emailCode })
  const isDone = state.status === "complete"

  useEffect(() => {
    if (isDone) router.replace("/welcome")
  }, [isDone, router])

  if (state.status === "error") {
    return (
      <AuthMessage
        title="We couldn't confirm your email"
        action={{ label: "Sign up again", href: "/signup" }}
      >
        {authErrorMessage(state.userError)}.
      </AuthMessage>
    )
  }
  return <AuthMessage title="Confirming your email">This only takes a moment.</AuthMessage>
}
