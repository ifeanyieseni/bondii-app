import { v } from "convex/values"
import { internalMutation, internalQuery } from "./_generated/server"
import { findProfile } from "./model/access"
import * as moderation from "./model/moderation"

// For the Bondii team, from the Convex dashboard or the command line. Everything
// here is internal, so members can't reach it.

/** Reports waiting for an answer, oldest first. */
export const openReports = internalQuery({
  args: {},
  handler: async (ctx) => {
    const reports = await ctx.db
      .query("reports")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .take(100)
    return await Promise.all(
      reports.map(async (report) => {
        const reported = await findProfile(ctx, report.reportedId)
        const reporter = report.reporterId && (await findProfile(ctx, report.reporterId))
        return {
          ...report,
          reportedName: reported?.fullName ?? "No profile",
          reportedIsClosed: reported?.closed !== undefined,
          reporterName: reporter ? reporter.fullName : "Bondii, automatically",
        }
      })
    )
  },
})

export const resolveReport = internalMutation({
  args: { reportId: v.id("reports") },
  returns: v.null(),
  handler: async (ctx, { reportId }) => {
    await ctx.db.patch("reports", reportId, { status: "resolved" })
    return null
  },
})

export const closeAccount = internalMutation({
  args: { userId: v.id("users"), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, { userId, reason }) => {
    await moderation.closeAccount(ctx, userId, reason)
    return null
  },
})

/** For an account closed by mistake. */
export const reopenAccount = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const profile = await findProfile(ctx, userId)
    if (profile === null) throw new Error("That person has no profile")
    await ctx.db.patch("profiles", profile._id, { closed: undefined })
    return null
  },
})

export const removeMessage = internalMutation({
  args: { messageId: v.id("messages") },
  returns: v.null(),
  handler: async (ctx, { messageId }) => {
    const message = await ctx.db.get("messages", messageId)
    if (message === null) throw new Error("There is no such message")
    await ctx.db.patch("messages", messageId, { removed: true })
    const room = await ctx.db.get("rooms", message.roomId)
    if (room?.lastMessage?.messageId === messageId) {
      await ctx.db.patch("rooms", room._id, { lastMessage: undefined })
    }
    return null
  },
})
