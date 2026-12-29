import {
  type CompleteSignUpResult,
  type SignUpResult,
} from "@convex-dev/auth/methods/email-password/server"
import { v } from "convex/values"
import { internal } from "./_generated/api"
import { mutation } from "./_generated/server"
import { bindToBrowser, checkCode, endCodes, pretendToSend } from "./model/emailCodes"
import { hashForNobody, sayTheyHaveAnAccount } from "./model/hideAccounts"
import { waitToSend } from "./model/limits"

// Joining with a 6-digit code instead of a link. Both take and give exactly what the
// library's own pair in auth.ts does, so its hooks work with `api.signUp`.

/**
 * Makes the account and emails a code. Asking again sends a new one. An address that already has
 * an account gets the same answer here, and an email that says so.
 */
export const signUpWithEmailPassword = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, { password, ...args }): Promise<SignUpResult> => {
    const email = args.email.trim()
    const retryAfterMs = await waitToSend(ctx, "signUp", email)
    if (retryAfterMs > 0) return { success: false, userError: { error: "RATE_LIMITED", retryAfterMs } }

    const result: SignUpResult = await ctx.runMutation(internal.auth.signUpWithEmailPassword, { email, password })
    if (result.success) await bindToBrowser(ctx, email, result.browserSecret)
    if (result.success || result.userError.error !== "EMAIL_TAKEN") return result

    const userError = await hashForNobody(ctx, password)
    if (userError !== null) return { success: false, userError }
    await sayTheyHaveAnAccount(ctx, email)
    return { success: true, browserSecret: await pretendToSend(ctx, "signUp", email) }
  },
})

/** Trades the code for a session, only in the browser that asked for it. */
export const completeSignUpWithEmailPassword = mutation({
  args: { emailCode: v.string(), browserSecret: v.string() },
  handler: async (ctx, { emailCode, browserSecret }): Promise<CompleteSignUpResult> => {
    const check = await checkCode(ctx, "signUp", browserSecret, emailCode)
    if (check.error !== null) return { status: "error", userError: { error: check.error } }
    await endCodes(ctx, "signUp", check.email)
    return await ctx.runMutation(internal.auth.completeSignUpWithEmailPassword, {
      emailCode: check.linkCode,
      browserSecret,
    })
  },
})
