import { setupConvexAuth } from "@convex-dev/auth/server"
import { setupEmailPassword, type SignInResult } from "@convex-dev/auth/methods/email-password/server"
import { setupGoogle } from "@convex-dev/auth/methods/google/server"
import type { DefaultFunctionArgs, RegisteredMutation } from "convex/server"
import { v } from "convex/values"
import { components, internal } from "./_generated/api"
import { mutation } from "./_generated/server"
import { canBePassword, hashForNobody } from "./model/hideAccounts"
import { waitToLogIn } from "./model/limits"
import { FROM, RESEND_API_KEY, SITE_URL } from "./model/sender"

// The cast is needed because the type names the Resend component.
const sendEmail = internal.emails.send as unknown as typeof components.resend.lib.sendEmail

const auth = setupConvexAuth({
  component: components.auth,
  // Every function looks the session up, so signing out or closing an account still works at once.
  // One minute, the default, made each open tab call the website every minute.
  accessTokenTtlSeconds: 15 * 60,
})
export const { signOut, refreshSession, isAuthenticated } = auth

/**
 * The library's own functions tell anyone who asks whether an address has an account, and it
 * makes them public. This leaves one for our own functions only.
 */
function keepInside<Args extends DefaultFunctionArgs, Result>(
  fn: RegisteredMutation<"public", Args, Result>
) {
  delete (fn as { isPublic?: true }).isPublic
  return Object.assign(fn, { isInternal: true }) as unknown as RegisteredMutation<"internal", Args, Result>
}

const library = setupEmailPassword(auth, {
  component: components.authEmail,
  passwordComponent: components.authPassword,
  emailSender: { kind: "resend", sendEmail, apiKey: RESEND_API_KEY, from: FROM },
  urls: {
    signUp: `${SITE_URL}/validate-email`,
    recovery: `${SITE_URL}/reset-password`,
    changeEmail: `${SITE_URL}/confirm-email-change`, // Not offered yet
  },
}).attachUserCallbacks({ createUser: internal.users.createUser })

// Browsers use signUp.ts, passwordReset.ts and signInWithEmailPassword below instead.
export const signUpWithEmailPassword = keepInside(library.signUpWithEmailPassword)
export const completeSignUpWithEmailPassword = keepInside(library.completeSignUpWithEmailPassword)
export const startPasswordRecovery = keepInside(library.startPasswordRecovery)
export const completePasswordRecovery = keepInside(library.completePasswordRecovery)
export const checkEmailPassword = keepInside(library.signInWithEmailPassword)

/** Logs in. An unknown address gets the same answer as a wrong password, after the same work. */
export const signInWithEmailPassword = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, { email, password }): Promise<SignInResult> => {
    const wrong: SignInResult = { status: "error", userError: { error: "INVALID_CREDENTIALS" } }
    const retryAfterMs = await waitToLogIn(ctx, email)
    if (retryAfterMs > 0) return { status: "error", userError: { error: "RATE_LIMITED", retryAfterMs } }
    if (!canBePassword(password)) return wrong

    const result: SignInResult = await ctx.runMutation(internal.auth.checkEmailPassword, { email, password })
    if (result.status === "complete" || result.userError.error === "RATE_LIMITED") return result
    if (result.userError.error === "USER_NOT_FOUND") await hashForNobody(ctx)
    return wrong
  },
})

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: [new URL(SITE_URL).origin],
}).attachUserCallbacks({ createUser: internal.users.createGoogleUser })
