import { v } from "convex/values"
import { components, internal } from "./_generated/api"
import { env, internalMutation } from "./_generated/server"
import { codeEmail } from "./model/emailCodes"

/** Every email from the sign-in library goes through here, in the shape Resend takes. */
export const send = internalMutation({
  args: {
    options: v.object({
      apiKey: v.string(),
      testMode: v.boolean(),
      initialBackoffMs: v.number(),
      retryAttempts: v.number(),
    }),
    from: v.string(),
    to: v.array(v.string()),
    subject: v.optional(v.string()),
    text: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    const email = { ...args, ...(await codeEmail(ctx, args.to[0], args.text ?? "")) }
    // Real email once Resend is set up, otherwise kept on this machine.
    return env.RESEND_API_KEY?.trim() && env.SENDER_EMAIL
      ? await ctx.runMutation(components.resend.lib.sendEmail, email)
      : await ctx.runMutation(internal.localEmails.keep, email)
  },
})

/** Removes a code once it has expired. */
export const forgetCode = internalMutation({
  args: { id: v.id("emailCodes") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if ((await ctx.db.get("emailCodes", id)) !== null) await ctx.db.delete("emailCodes", id)
    return null
  },
})
