import {
  type CompleteSignUpResult,
  type SignUpResult,
} from "@convex-dev/auth/methods/email-password/server"
import { v } from "convex/values"
import { api } from "./_generated/api"
import { mutation } from "./_generated/server"
import { bindToBrowser, checkCode, endCodes } from "./model/emailCodes"
import { waitForCodes } from "./model/limits"

// Joining with a 6-digit code instead of a link. Both take and give exactly what the
// library's own pair in auth.ts does, so its hooks work with `api.signUp`.

/** Makes the account and emails a code. Asking again sends a new one. */
export const signUpWithEmailPassword = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args): Promise<SignUpResult> => {
    const retryAfterMs = await waitForCodes(ctx, "signUp", args.email)
    if (retryAfterMs > 0) return { success: false, userError: { error: "RATE_LIMITED", retryAfterMs } }

    const result: SignUpResult = await ctx.runMutation(api.auth.signUpWithEmailPassword, args)
    if (result.success) await bindToBrowser(ctx, args.email, result.browserSecret)
    return result
  },
})

/** Trades the code for a session, only in the browser that asked for it. */
export const completeSignUpWithEmailPassword = mutation({
  args: { emailCode: v.string(), browserSecret: v.string() },
  handler: async (ctx, { emailCode, browserSecret }): Promise<CompleteSignUpResult> => {
    const check = await checkCode(ctx, "signUp", browserSecret, emailCode)
    if (check.error !== null) return { status: "error", userError: { error: check.error } }
    await endCodes(ctx, "signUp", check.email)
    return await ctx.runMutation(api.auth.completeSignUpWithEmailPassword, {
      emailCode: check.linkCode,
      browserSecret,
    })
  },
})
