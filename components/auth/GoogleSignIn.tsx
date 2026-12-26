"use client"

import { useEffect, useState, type ReactNode } from "react"
import { useConvexAuth, useQuery } from "convex/react"
import {
  useOauth,
  useSignInWithGoogle,
  type OauthFlowError,
} from "@convex-dev/auth/methods/google/react"
import { useRouter } from "next/navigation"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { FieldError, FieldSeparator } from "@/components/ui/field"
import { errorMessage } from "@/lib/error-message"
import { revealClassName } from "@/lib/motion"
import { cn } from "@/lib/utils"

interface GoogleSignInProps {
  /** True when Google has just sent the person back to this page. */
  isReturning: boolean
  /** Shown under the button, and hidden along with it. */
  children?: ReactNode
}

/** Logs in or joins with Google. Shows nothing until Google sign-in is set up. */
export function GoogleSignIn({ isReturning, children }: GoogleSignInProps) {
  const router = useRouter()
  const options = useQuery(api.users.signInOptions)
  const { isLoading, isAuthenticated } = useConvexAuth()
  const { signIn } = useSignInWithGoogle(api.auth)
  const { flowError } = useOauth()
  const [isLeaving, setIsLeaving] = useState(false)
  const [startError, setStartError] = useState("")

  // Google finishes on page load, so there is no button press to move on from.
  useEffect(() => {
    if (isReturning && isAuthenticated) router.replace("/dashboard")
  }, [isReturning, isAuthenticated, router])

  // Pressing Back from Google can bring this page back exactly as it was left.
  useEffect(() => {
    const handleShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsLeaving(false)
    }
    window.addEventListener("pageshow", handleShow)
    return () => window.removeEventListener("pageshow", handleShow)
  }, [])

  if (!options?.google) return null

  const handleClick = async () => {
    setIsLeaving(true)
    setStartError("")
    const result = await signIn()
    if (result.status === "redirect") return
    setStartError(errorMessage(result.userError.cause))
    setIsLeaving(false)
  }

  const isFinishing = isReturning && (isLoading || isAuthenticated)
  const problem = startError || (flowError && flowErrorMessage(flowError))

  return (
    <div className={cn("flex flex-col gap-5", revealClassName)}>
      <FieldSeparator className="my-0 *:data-[slot=field-separator-content]:bg-black">or</FieldSeparator>
      <Button
        type="button"
        variant="outline"
        size="xl"
        className="w-full"
        disabled={isLeaving || isFinishing}
        onClick={handleClick}
      >
        <GoogleLogo />
        {isFinishing ? "Logging you in…" : isLeaving ? "Opening Google…" : "Continue with Google"}
      </Button>
      {problem && <FieldError>{problem}</FieldError>}
      {children}
    </div>
  )
}

function flowErrorMessage(problem: OauthFlowError): string {
  switch (problem.error) {
    case "ACCESS_DENIED":
      return "Google sign-in was cancelled"
    case "EXPIRED":
      return "That took too long. Try again"
    case "INVALID_FLOW":
      return "That didn't finish. Choose Continue with Google to try again"
    case "OTHER_ERROR":
      return errorMessage(problem.cause)
    default:
      return problem satisfies never
  }
}

/** Google's own mark. Its rules don't allow other colours. */
function GoogleLogo() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z" />
    </svg>
  )
}
