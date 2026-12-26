import { cronJobs } from "convex/server"
import { v } from "convex/values"
import { components, internal } from "./_generated/api"
import { internalMutation } from "./_generated/server"

const WEEK = 7 * 24 * 60 * 60 * 1000

/** Sent emails hold addresses and sign-in links, so copies are not kept for long. */
export const deleteOldEmails = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await ctx.runMutation(components.resend.lib.cleanupAbandonedEmails, { olderThan: WEEK })
    return null
  },
})

const crons = cronJobs()
crons.daily("delete old emails", { hourUTC: 3 }, internal.crons.deleteOldEmails)

export default crons
