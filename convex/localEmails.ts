import { v } from "convex/values"
import { internalMutation, query } from "./_generated/server"
import { isLocalDev } from "./model/environment"

/** Stands in for Resend's `sendEmail` on a developer's machine. */
export const keep = internalMutation({
  args: {
    options: v.any(), // Resend's own settings, not used here
    from: v.string(),
    to: v.array(v.string()),
    subject: v.optional(v.string()),
    text: v.optional(v.string()),
    html: v.optional(v.string()),
    idempotencyKey: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    if (!isLocalDev()) {
      throw new Error("Email is not set up. Add RESEND_API_KEY and SENDER_EMAIL.")
    }
    return await ctx.db.insert("localEmails", {
      to: args.to[0].toLowerCase(),
      subject: args.subject ?? "",
      text: args.text ?? "",
    })
  },
})

/** The code or link in the newest email to an address. Always null outside local development. */
export const latest = query({
  args: { to: v.string() },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, args) => {
    if (!isLocalDev()) return null
    const email = await ctx.db
      .query("localEmails")
      .withIndex("by_to", (q) => q.eq("to", args.to.trim().toLowerCase()))
      .order("desc")
      .first()
    return email?.text.match(/https?:\/\/\S+|\b\d{6}\b/)?.[0] ?? null
  },
})
