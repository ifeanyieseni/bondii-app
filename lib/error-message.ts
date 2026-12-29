import { ConvexError } from "convex/values"

const FALLBACK = "Something went wrong. Please try again"

/** The server's own message when it meant one for the screen. */
export function errorMessage(error: unknown) {
  if (error instanceof ConvexError && typeof error.data === "string") return error.data
  console.error(error)
  return FALLBACK
}

type AuthError =
  | { error: "PASSWORD_TOO_SHORT"; minimumLength: number }
  | { error: "PASSWORD_TOO_LONG"; maximumLength: number }
  | { error: "RATE_LIMITED"; retryAfterMs: number }
  | { error: "OTHER_ERROR"; cause: unknown }
  | {
      error:
        | "INVALID_EMAIL"
        | "EMAIL_TAKEN"
        | "PASSWORD_HAS_SURROUNDING_WHITESPACE"
        | "PASSWORD_TOO_COMMON"
        | "MISSING_SECRET"
        | "INVALID_CHALLENGE"
        | "INCORRECT_CODE"
    }

/** The same problems in words for a typed code rather than a link. */
export function codeErrorMessage(problem: AuthError): string {
  switch (problem.error) {
    case "INCORRECT_CODE":
      return "That code isn't right, or it's too old. Use the one in our newest email"
    case "INVALID_CHALLENGE":
      return "That code no longer works. Send a new one"
    case "MISSING_SECRET":
      return "This browser didn't ask for a code. Go back and start again here"
    default:
      return authErrorMessage(problem)
  }
}

export function authErrorMessage(problem: AuthError): string {
  switch (problem.error) {
    case "INVALID_EMAIL":
      return "Enter a valid email address"
    case "EMAIL_TAKEN":
      return "There is already an account with this email. Log in instead"
    case "PASSWORD_TOO_SHORT":
      return `Password must be at least ${problem.minimumLength} characters`
    case "PASSWORD_TOO_LONG":
      return `Password must be ${problem.maximumLength} characters or fewer`
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "Password can't start or end with a space"
    case "PASSWORD_TOO_COMMON":
      return "Too many people use this password. Choose a different one"
    case "RATE_LIMITED": {
      const minutes = Math.ceil(problem.retryAfterMs / 60_000)
      return `Too many tries. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`
    }
    case "MISSING_SECRET":
      return "Open the link in the same browser you started from"
    case "INVALID_CHALLENGE":
      return "This link has expired or was already used"
    case "INCORRECT_CODE":
      return "There is a newer link. Open the latest email we sent you"
    case "OTHER_ERROR":
      return errorMessage(problem.cause)
    default:
      return problem satisfies never
  }
}
