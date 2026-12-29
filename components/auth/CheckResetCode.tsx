"use client"

import { useEffect, useRef } from "react"
import { useCompletePasswordRecovery } from "@convex-dev/auth/methods/email-password/react"
import { api } from "@/convex/_generated/api"
import type { CheckCodeProps } from "@/components/auth/CodeStep"
import { codeErrorMessage } from "@/lib/error-message"

/** Checks a code once, when this appears. A right one still works for saving the password. */
export function CheckResetCode({ code, onWrong, onConfirmed }: CheckCodeProps) {
  const state = useCompletePasswordRecovery(api.passwordReset, { emailCode: code })
  const isAsked = useRef(false)

  useEffect(() => {
    if (state.status === "loading" || state.status === "complete" || isAsked.current) return
    isAsked.current = true
    if (state.status === "error") {
      onWrong(codeErrorMessage(state.userError))
      return
    }
    // An empty password asks only about the code. Too short means that the code was right.
    void state.completePasswordRecovery({ newPassword: "" }).then((result) => {
      if (result.status === "complete") return
      if (result.userError.error === "PASSWORD_TOO_SHORT") onConfirmed(code)
      else onWrong(codeErrorMessage(result.userError))
    })
  }, [state, code, onWrong, onConfirmed])

  return null
}
