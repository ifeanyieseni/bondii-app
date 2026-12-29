import { internal } from "../_generated/api"
import { env, type MutationCtx } from "../_generated/server"

export const SITE_URL = env.SITE_URL ?? "http://localhost:3250"
// A pasted key can carry a line break, which stops every email from sending.
export const RESEND_API_KEY = env.RESEND_API_KEY?.trim() ?? ""
export const FROM = `Bondii <${env.SENDER_EMAIL ?? "local@bondii.test"}>`

/** For the few emails that don't come from the sign-in library. */
export async function sendEmail(ctx: MutationCtx, to: string, subject: string, text: string) {
  await ctx.runMutation(internal.emails.send, {
    options: { apiKey: RESEND_API_KEY, testMode: false, initialBackoffMs: 30_000, retryAttempts: 5 },
    from: FROM,
    to: [to],
    subject,
    text,
  })
}
