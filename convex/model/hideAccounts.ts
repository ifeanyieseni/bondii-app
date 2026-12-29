import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/email-password"
import { components } from "../_generated/api"
import type { MutationCtx } from "../_generated/server"
import { sendEmail, SITE_URL } from "./sender"

// Nobody may find out from us who is on Bondii. An address with an account and one without
// get the same answers, the same limits and about the same wait.

const MAX_PASSWORD_LENGTH = 100 // The library's own

/** Whether anyone could have chosen this password here. */
export const canBePassword = (password: string) =>
  password.length >= DEFAULT_MIN_PASSWORD_LENGTH &&
  password.length <= MAX_PASSWORD_LENGTH &&
  password.trim() === password

/**
 * Hashing a password takes long enough to notice, so this does it when there is no account to
 * do it for. No address leads to "nobody", so what it saves opens nothing. Gives what is wrong
 * with the password, if anything.
 */
export async function hashForNobody(ctx: MutationCtx, password: string = crypto.randomUUID()) {
  const saved = await ctx.runMutation(components.authPassword.public._internal_dangerous_setPassword, {
    userId: "nobody",
    password,
    minimumLength: DEFAULT_MIN_PASSWORD_LENGTH,
  })
  return saved.success ? null : saved.userError
}

/** Tells the owner of an address, and only them, that they have an account already. */
export async function sayTheyHaveAnAccount(ctx: MutationCtx, email: string) {
  await sendEmail(
    ctx,
    email,
    "You already have a Bondii account",
    "Someone tried to join Bondii with this email address, but it already has an account.\n\n" +
      `If that was you, log in here: ${SITE_URL}/login\n` +
      `If you forgot your password, choose a new one here: ${SITE_URL}/forgot-password\n\n` +
      "If it wasn't you, you can ignore this email. Nothing has changed."
  )
}
