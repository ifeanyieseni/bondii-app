import {
  type CheckPasswordRecoveryResult,
  type CompletePasswordRecoveryResult,
  type StartPasswordRecoveryResult,
} from "@convex-dev/auth/methods/email-password/server"
import { v } from "convex/values"
import { internal } from "./_generated/api"
import { mutation, query } from "./_generated/server"
import { bindToBrowser, checkCode, endCodes, pretendToSend } from "./model/emailCodes"
import { waitToSend } from "./model/limits"

// A new password with a 6-digit code instead of a link. All three take and give what the
// library's own do, so its hooks work with `api.passwordReset`.

/** Emails a code. An address without an account gets the same answer, and no email. */
export const startPasswordRecovery = mutation({
  args: { email: v.string() },
  handler: async (ctx, args): Promise<StartPasswordRecoveryResult> => {
    const email = args.email.trim()
    const retryAfterMs = await waitToSend(ctx, "reset", email)
    if (retryAfterMs > 0) return { success: false, userError: { error: "RATE_LIMITED", retryAfterMs } }

    const result: StartPasswordRecoveryResult = await ctx.runMutation(internal.auth.startPasswordRecovery, { email })
    if (result.success) {
      await bindToBrowser(ctx, result.sentTo, result.browserSecret)
      return { ...result, sentTo: email }
    }
    if (result.userError.error !== "EMAIL_NOT_FOUND") return result
    return { success: true, browserSecret: await pretendToSend(ctx, "reset", email), sentTo: email }
  },
})

/**
 * The library's hook asks this before it lets anyone type a password. It can't say whether
 * the code is right, because a query can't count wrong guesses.
 */
export const checkPasswordRecovery = query({
  args: { emailCode: v.string(), browserSecret: v.string() },
  handler: async (): Promise<CheckPasswordRecoveryResult> => ({ success: true }),
})

/**
 * Sets the new password, signs out every other device and signs in here. With an empty password
 * it only checks the code: a right one gives PASSWORD_TOO_SHORT and still works afterwards.
 */
export const completePasswordRecovery = mutation({
  args: { emailCode: v.string(), browserSecret: v.string(), newPassword: v.string() },
  handler: async (ctx, { emailCode, browserSecret, newPassword }): Promise<CompletePasswordRecoveryResult> => {
    const check = await checkCode(ctx, "reset", browserSecret, emailCode)
    // One answer for every bad code, so it doesn't tell a stranger who has an account.
    if (check.error !== null) return { status: "error", userError: { error: "INCORRECT_CODE" } }
    const result: CompletePasswordRecoveryResult = await ctx.runMutation(internal.auth.completePasswordRecovery, {
      emailCode: check.linkCode,
      browserSecret,
      newPassword,
    })
    if (result.status === "complete") await endCodes(ctx, "reset", check.email)
    return result
  },
})
