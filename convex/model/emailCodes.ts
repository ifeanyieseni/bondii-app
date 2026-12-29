import type { Infer } from "convex/values"
import { internal } from "../_generated/api"
import type { MutationCtx } from "../_generated/server"
import type { codeKind } from "../schema"
import { countWrongCode, waitForCodes } from "./limits"

// The library proves an address with a long secret in a link. People get a short code
// instead, and the long secret stays here until the right code comes back.

export type CodeKind = Infer<typeof codeKind>

const MAX_GUESSES = 5
const MINUTE = 60 * 1000
const LINK = /\/(validate-email|reset-password)\?code=([\w-]+)/

const LASTS = { signUp: 15, reset: 10 } // Minutes. The library's own secret for a reset lasts 10

// By the page that the library's link would open.
const EMAILS = {
  "validate-email": {
    kind: "signUp",
    subject: "is your Bondii code",
    where: "Type it on the page where you signed up.",
    ignore: "If you didn't try to join Bondii, you can ignore this email.",
  },
  "reset-password": {
    kind: "reset",
    subject: "is your code to reset your Bondii password",
    where: "Type it on the page where you asked to reset your password.",
    ignore: "If you didn't ask for this, you can ignore this email. Your password stays the same.",
  },
} as const

const lower = (email: string) => email.trim().toLowerCase()

async function saveCode(
  ctx: MutationCtx,
  row: { kind: CodeKind; email: string; code: string; linkCode: string; browserHash?: string }
) {
  const lasts = LASTS[row.kind] * MINUTE
  const id = await ctx.db.insert("emailCodes", { ...row, wrongGuesses: 0, expiresAt: Date.now() + lasts })
  await ctx.scheduler.runAfter(lasts, internal.emails.forgetCode, { id })
}

/** The email with a code to send instead of one with a link, or null for any other email. */
export async function codeEmail(ctx: MutationCtx, to: string, text: string) {
  const link = text.match(LINK)
  if (link === null) return null
  const { kind, subject, where, ignore } = EMAILS[link[1] as keyof typeof EMAILS]
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0")
  await saveCode(ctx, { kind, email: lower(to), code, linkCode: link[2] })
  return {
    subject: `${code} ${subject}`,
    text:
      `Your Bondii code is ${code}\n\n` +
      `${where} It works for ${LASTS[kind]} minutes.\n\n` +
      "Don't share it with anyone. Bondii will never ask you for it.\n\n" +
      ignore,
  }
}

/**
 * For an address we can't send a code to. It leaves a code that nobody can guess, so wrong ones
 * are counted as they are for a real one, and nobody can tell the two apart.
 */
export async function pretendToSend(ctx: MutationCtx, kind: CodeKind, email: string) {
  const browserSecret = crypto.randomUUID()
  const browserHash = await hash(browserSecret)
  await saveCode(ctx, { kind, email: lower(email), code: crypto.randomUUID(), linkCode: "", browserHash })
  return browserSecret
}

/** Ties the code that was just sent to the browser that asked for it. */
export async function bindToBrowser(ctx: MutationCtx, email: string, browserSecret: string) {
  const row = await ctx.db
    .query("emailCodes")
    .withIndex("by_email", (q) => q.eq("email", lower(email)))
    .order("desc")
    .first()
  if (row === null) throw new Error("The email went out without a code")
  await ctx.db.patch("emailCodes", row._id, { browserHash: await hash(browserSecret) })
}

/**
 * Checks a typed code, only for the browser that asked for it, and counts a wrong one.
 * Callers must return the error, not throw it, because throwing would undo the count.
 */
export async function checkCode(ctx: MutationCtx, kind: CodeKind, browserSecret: string, code: string) {
  const browserHash = await hash(browserSecret)
  const row = await ctx.db
    .query("emailCodes")
    .withIndex("by_browser", (q) => q.eq("browserHash", browserHash))
    .unique()
  const isOver =
    row === null || row.kind !== kind || row.expiresAt <= Date.now() || row.wrongGuesses >= MAX_GUESSES
  if (isOver || (await waitForCodes(ctx, kind, row.email)) > 0) return { error: "INVALID_CHALLENGE" } as const
  if (code === row.code) return { error: null, email: row.email, linkCode: row.linkCode } as const

  const wrongGuesses = row.wrongGuesses + 1
  await ctx.db.patch("emailCodes", row._id, { wrongGuesses })
  await countWrongCode(ctx, kind, row.email)
  return { error: wrongGuesses < MAX_GUESSES ? "INCORRECT_CODE" : "INVALID_CHALLENGE" } as const
}

/** Ends every code of one kind for an address, once one of them has done its job. */
export async function endCodes(ctx: MutationCtx, kind: CodeKind, email: string) {
  const rows = ctx.db.query("emailCodes").withIndex("by_email", (q) => q.eq("email", email))
  for await (const row of rows) {
    if (row.kind === kind) await ctx.db.delete("emailCodes", row._id)
  }
}

async function hash(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}
