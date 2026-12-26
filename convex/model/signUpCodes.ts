import { internal } from "../_generated/api"
import type { MutationCtx } from "../_generated/server"

// The library proves an address with a long secret in a link. People get a short code
// instead, and the long secret stays here until the right code comes back.

export const MAX_GUESSES = 5
const MINUTES = 15
const LIFETIME = MINUTES * 60 * 1000
const LINK = /\/validate-email\?code=([\w-]+)/

const lower = (email: string) => email.trim().toLowerCase()

/** The email with a code to send instead of one with a sign-up link, or null for any other email. */
export async function codeEmail(ctx: MutationCtx, to: string, text: string) {
  const linkCode = text.match(LINK)?.[1]
  if (linkCode === undefined) return null
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0")
  const id = await ctx.db.insert("signUpCodes", {
    email: lower(to),
    code,
    linkCode,
    wrongGuesses: 0,
    expiresAt: Date.now() + LIFETIME,
  })
  await ctx.scheduler.runAfter(LIFETIME, internal.signUp.forget, { id })
  return {
    subject: `${code} is your Bondii code`,
    text:
      `Your Bondii code is ${code}\n\n` +
      `Type it on the page where you signed up. It works for ${MINUTES} minutes.\n\n` +
      "Don't share it with anyone. Bondii will never ask you for it.\n\n" +
      "If you didn't try to join Bondii, you can ignore this email.",
  }
}

/** Ties the code that was just sent to the browser that asked for it. */
export async function bindToBrowser(ctx: MutationCtx, email: string, browserSecret: string) {
  const row = await ctx.db
    .query("signUpCodes")
    .withIndex("by_email", (q) => q.eq("email", lower(email)))
    .order("desc")
    .first()
  if (row === null) throw new Error("The sign-up email went out without a code")
  await ctx.db.patch("signUpCodes", row._id, { browserHash: await hash(browserSecret) })
}

/** The code that this browser is waiting for. */
export async function findCode(ctx: MutationCtx, browserSecret: string) {
  const browserHash = await hash(browserSecret)
  return await ctx.db
    .query("signUpCodes")
    .withIndex("by_browser", (q) => q.eq("browserHash", browserHash))
    .unique()
}

async function hash(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}
