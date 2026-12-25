import { setupConvexAuthServer } from "@convex-dev/auth/ssr"
import { api } from "@/convex/_generated/api"

export const auth = setupConvexAuthServer({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
  refreshSession: api.auth.refreshSession,
  signOut: api.auth.signOut,
  // Only functions that start a session belong here. Anything else is refused.
  signIn: [
    api.auth.signInWithEmailPassword,
    api.auth.completeSignUpWithEmailPassword,
    api.auth.completePasswordRecovery,
    api.auth.completeSignInWithGoogle,
  ],
  cookieOptions: { secure: process.env.NODE_ENV === "production" },
})
