import { setupConvexAuth } from "@convex-dev/auth/server"
import { setupEmailPassword } from "@convex-dev/auth/methods/email-password/server"
import { setupGoogle } from "@convex-dev/auth/methods/google/server"
import { components, internal } from "./_generated/api"
import { env } from "./_generated/server"

const SITE_URL = env.SITE_URL ?? "http://localhost:3250"
// A pasted key can carry a line break, which stops every email from sending.
const RESEND_API_KEY = env.RESEND_API_KEY?.trim()

// Real email once Resend is set up, otherwise kept on this machine.
// The cast is needed because the type names the Resend component.
type SendEmail = typeof components.resend.lib.sendEmail
const sendEmail: SendEmail =
  RESEND_API_KEY && env.SENDER_EMAIL
    ? components.resend.lib.sendEmail
    : (internal.localEmails.keep as unknown as SendEmail)

const auth = setupConvexAuth({ component: components.auth })
export const { signOut, refreshSession, isAuthenticated } = auth

export const {
  signUpWithEmailPassword,
  completeSignUpWithEmailPassword,
  signInWithEmailPassword,
  startPasswordRecovery,
  checkPasswordRecovery,
  completePasswordRecovery,
} = setupEmailPassword(auth, {
  component: components.authEmail,
  passwordComponent: components.authPassword,
  emailSender: {
    kind: "resend",
    sendEmail,
    apiKey: RESEND_API_KEY ?? "",
    from: `Bondii <${env.SENDER_EMAIL ?? "local@bondii.test"}>`,
  },
  urls: {
    signUp: `${SITE_URL}/validate-email`,
    recovery: `${SITE_URL}/reset-password`,
    changeEmail: `${SITE_URL}/confirm-email-change`, // Not offered yet
  },
}).attachUserCallbacks({ createUser: internal.users.createUser })

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: [new URL(SITE_URL).origin],
}).attachUserCallbacks({ createUser: internal.users.createGoogleUser })
