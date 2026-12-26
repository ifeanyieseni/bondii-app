import {
  type CompleteSignUpResult,
  type SignUpResult,
} from "@convex-dev/auth/methods/email-password/server"
import { v } from "convex/values"
import { api } from "./_generated/api"
import { internalMutation, mutation } from "./_generated/server"
import { countWrongCode, waitForCodes } from "./model/limits"
import { bindToBrowser, findCode, MAX_GUESSES } from "./model/signUpCodes"

// Joining with a 6-digit code instead of a link. Both take and give exactly what the
// library's own pair in auth.ts does, so its hooks work with `api.signUp`.

/** Makes the account and emails a code. Asking again sends a new one. */
export const signUpWithEmailPassword = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args): Promise<SignUpResult> => {
    const retryAfterMs = await waitForCodes(ctx, args.email)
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
    const row = await findCode(ctx, browserSecret)
    const isOver = row === null || row.expiresAt <= Date.now() || row.wrongGuesses >= MAX_GUESSES
    if (isOver || (await waitForCodes(ctx, row.email)) > 0) {
      return { status: "error", userError: { error: "INVALID_CHALLENGE" } }
    }
    if (emailCode !== row.code) {
      // Returned, not thrown. An error would undo the count.
      const wrongGuesses = row.wrongGuesses + 1
      await ctx.db.patch("signUpCodes", row._id, { wrongGuesses })
      await countWrongCode(ctx, row.email)
      const error = wrongGuesses < MAX_GUESSES ? "INCORRECT_CODE" : "INVALID_CHALLENGE"
      return { status: "error", userError: { error } }
    }
    await ctx.db.delete("signUpCodes", row._id)
    return await ctx.runMutation(api.auth.completeSignUpWithEmailPassword, {
      emailCode: row.linkCode,
      browserSecret,
    })
  },
})

/** Removes a code once it has expired. */
export const forget = internalMutation({
  args: { id: v.id("signUpCodes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if ((await ctx.db.get("signUpCodes", id)) !== null) await ctx.db.delete("signUpCodes", id)
    return null
  },
})
