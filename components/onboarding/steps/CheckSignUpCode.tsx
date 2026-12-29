"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useCompleteSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import type { CheckCodeProps } from "@/components/auth/CodeStep"
import { codeErrorMessage } from "@/lib/error-message"

/** The library checks a code once, when this appears. A right one also logs in. */
export function CheckSignUpCode({ code, onWrong, onConfirmed }: CheckCodeProps) {
  const router = useRouter()
  const state = useCompleteSignUpWithEmailPassword(api.signUp, { emailCode: code })
  const isReported = useRef(false)

  useEffect(() => {
    if (state.status === "loading" || isReported.current) return
    isReported.current = true
    if (state.status === "error") {
      onWrong(codeErrorMessage(state.userError))
    } else {
      onConfirmed(code)
      router.replace("/welcome")
    }
  }, [state, code, onWrong, onConfirmed, router])

  return null
}
