import { v } from "convex/values"
import { components } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server"
import { fail, findProfile, requireTeam } from "./model/access"
import * as moderation from "./model/moderation"
import { addNews } from "./model/news"
import { notify } from "./model/notify"
import { goingTo, scheduleClose, scheduleReminder } from "./model/outings"
import { paymentsFor } from "./model/payments"
import { allPhotoIds, claimPicture, deletePhoto, findPhoto } from "./model/photos"
import { readPlan } from "./model/plans"
import { releaseVoice } from "./model/voice"
import { HELP_TOPICS, MAX_HELP_LENGTH } from "../lib/help"
import { ageOn } from "../lib/people"
import { OUTING_REASONS, paidOutingRules } from "../lib/outing-rules"
import { PHOTO_REASONS, reasonLabel } from "../lib/team"
import { cancelUntil } from "../lib/ticket-rules"

// The team page. Every function a browser can call starts with requireTeam.

const MOST_SHOWN = 50

async function log(
  ctx: MutationCtx,
  teamUserId: Id<"users">,
  aboutId: Id<"users">,
  action: string
) {
  await ctx.db.insert("teamLog", { teamUserId, aboutId, action })
}

const waitingOutings = (ctx: QueryCtx) =>
  ctx.db
    .query("outings")
    .withIndex("by_status_and_start", (q) => q.eq("status", "pending"))
    .take(MOST_SHOWN)

const waitingHelp = (ctx: QueryCtx) =>
  ctx.db
    .query("helpRequests")
    .withIndex("by_status", (q) => q.eq("status", "open"))
    .take(MOST_SHOWN)

/** How much is waiting, for the menu and the tabs. Stops counting at 50. */
export const waiting = query({
  args: {},
  returns: v.object({
    photos: v.number(),
    hangouts: v.number(),
    reports: v.number(),
    help: v.number(),
  }),
  handler: async (ctx) => {
    await requireTeam(ctx)
    const photos = await ctx.db
      .query("photoOwners")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(MOST_SHOWN)
    const hangouts = await waitingOutings(ctx)
    const reports = await ctx.db
      .query("reports")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .take(MOST_SHOWN)
    const help = await waitingHelp(ctx)
    return {
      photos: photos.length,
      hangouts: hangouts.length,
      reports: reports.length,
      help: help.length,
    }
  },
})

/** Photos nobody has checked, oldest first. */
export const photos = query({
  args: {},
  returns: v.array(
    v.object({
      storageId: v.id("_storage"),
      url: v.union(v.string(), v.null()),
      userId: v.id("users"),
      name: v.string(),
      age: v.number(),
      addedAt: v.number(),
    })
  ),
  handler: async (ctx) => {
    await requireTeam(ctx)
    const waitingPhotos = await ctx.db
      .query("photoOwners")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .take(MOST_SHOWN)
    const list = await Promise.all(
      waitingPhotos.map(async ({ storageId, userId, _creationTime }) => {
        const profile = await findProfile(ctx, userId)
        return (
          profile && {
            storageId,
            url: await ctx.storage.getUrl(storageId),
            userId,
            name: profile.fullName,
            age: ageOn(profile.birthDate, Date.now()),
            addedAt: _creationTime,
          }
        )
      })
    )
    return list.filter((photo) => photo !== null)
  },
})

/** A photo still in the queue, with its owner. Null when someone got there first. */
async function findWaitingPhoto(ctx: MutationCtx, storageId: Id<"_storage">) {
  const photo = await findPhoto(ctx, storageId)
  const profile = photo?.status === "pending" ? await findProfile(ctx, photo.userId) : null
  return photo && profile ? { photo, profile } : null
}

export const approvePhoto = mutation({
  args: { storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { storageId }) => {
    const me = await requireTeam(ctx)
    const found = await findWaitingPhoto(ctx, storageId)
    if (found === null) return null
    const { photo, profile } = found
    await ctx.db.patch("photoOwners", photo._id, { status: "approved" })
    await ctx.db.patch("profiles", profile._id, {
      photoIds: [...profile.photoIds, storageId],
      pendingPhotoIds: profile.pendingPhotoIds?.filter((id) => id !== storageId),
    })
    await log(ctx, me.userId, profile.userId, "Approved a photo")
    return null
  },
})

/** Deletes the photo and tells its owner why, so they can add a better one. */
export const rejectPhoto = mutation({
  args: {
    storageId: v.id("_storage"),
    reason: v.union(...PHOTO_REASONS.map(({ id }) => v.literal(id))),
  },
  returns: v.null(),
  handler: async (ctx, { storageId, reason }) => {
    const me = await requireTeam(ctx)
    const found = await findWaitingPhoto(ctx, storageId)
    if (found === null) return null
    const { profile } = found
    const { label, message } = PHOTO_REASONS.find((item) => item.id === reason)!
    await ctx.db.patch("profiles", profile._id, {
      pendingPhotoIds: profile.pendingPhotoIds?.filter((id) => id !== storageId),
      photoNote: message,
    })
    await deletePhoto(ctx, storageId)
    await log(ctx, me.userId, profile.userId, `Turned down a photo: ${label}`)
    return null
  },
})

/** Hangouts nobody has checked, the ones that start soonest first. */
export const hangouts = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("outings"),
      title: v.string(),
      description: v.string(),
      category: v.string(),
      startsAt: v.number(),
      endsAt: v.number(),
      area: v.string(),
      region: v.string(),
      meetingPoint: v.string(),
      spotsTotal: v.number(),
      photoUrl: v.union(v.string(), v.null()), // Uploaded by the host, so it needs a look too
      host: v.object({ userId: v.id("users"), name: v.string(), age: v.number() }),
    })
  ),
  handler: async (ctx) => {
    await requireTeam(ctx)
    const list = await Promise.all(
      (await waitingOutings(ctx)).map(async (outing) => {
        const host = outing.hostId ? await findProfile(ctx, outing.hostId) : null
        return (
          host && {
            _id: outing._id,
            title: outing.title,
            description: outing.description,
            category: outing.category,
            startsAt: outing.startsAt,
            endsAt: outing.endsAt,
            area: outing.area,
            region: outing.region,
            meetingPoint: outing.meetingPoint,
            spotsTotal: outing.spotsTotal,
            photoUrl: (outing.photoId && outing.imageUrl) ?? null,
            host: {
              userId: host.userId,
              name: host.fullName,
              age: ageOn(host.birthDate, Date.now()),
            },
          }
        )
      })
    )
    return list.filter((outing) => outing !== null)
  },
})

/** Adds a hangout from Bondii itself that people pay for. Members can join it right away. */
export const addPaidHangout = mutation({
  args: {
    category: v.string(),
    title: v.string(),
    description: v.string(),
    date: v.string(), // YYYY-MM-DD and HH:MM, in Lagos time
    time: v.string(),
    hours: v.number(),
    region: v.string(),
    area: v.string(),
    meetingPoint: v.string(),
    groupSize: v.number(),
    priceNaira: v.number(),
    photoId: v.optional(v.id("_storage")),
  },
  returns: v.id("outings"),
  handler: async (ctx, { photoId, ...answers }) => {
    const me = await requireTeam(ctx)
    const plan = readPlan(paidOutingRules, answers)
    const id = await ctx.db.insert("outings", {
      ...plan,
      ...(photoId && (await claimPicture(ctx, photoId))),
      roomId: await ctx.db.insert("rooms", { kind: "hangout", messageCount: 0 }),
      spotsTaken: 0,
      status: "upcoming",
    })
    await scheduleClose(ctx, id, plan.startsAt)
    await scheduleReminder(ctx, (await ctx.db.get("outings", id))!)
    await log(ctx, me.userId, me.userId, `Added a paid hangout: ${plan.title}`)
    return id
  },
})

/** Bondii's own hangouts and who paid, to check at the door. They stay as long as they can be called off. */
export const paidHangouts = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("outings"),
      title: v.string(),
      startsAt: v.number(),
      endsAt: v.number(),
      area: v.string(),
      region: v.string(),
      priceKobo: v.number(),
      spotsTotal: v.number(),
      paidKobo: v.number(), // Refunds taken off
      guests: v.array(
        v.object({ userId: v.id("users"), name: v.string(), ticket: v.union(v.string(), v.null()) })
      ),
    })
  ),
  handler: async (ctx) => {
    await requireTeam(ctx)
    const ours = await Promise.all(
      (["upcoming", "past"] as const).map((status) =>
        ctx.db
          .query("outings")
          .withIndex("by_host_and_status", (q) => q.eq("hostId", undefined).eq("status", status))
          .order("desc")
          .take(MOST_SHOWN)
      )
    )
    const current = ours
      .flat()
      .filter(({ priceKobo, endsAt }) => priceKobo > 0 && cancelUntil(endsAt) > Date.now())
      .sort((a, b) => a.startsAt - b.startsAt)
    return await Promise.all(
      current.map(async (outing) => {
        const payments = await paymentsFor(ctx, outing._id)
        const people = await goingTo(ctx, outing, outing.spotsTotal)
        return {
          _id: outing._id,
          title: outing.title,
          startsAt: outing.startsAt,
          endsAt: outing.endsAt,
          area: outing.area,
          region: outing.region,
          priceKobo: outing.priceKobo,
          spotsTotal: outing.spotsTotal,
          paidKobo: payments.reduce((sum, { amountKobo }) => sum + amountKobo, 0),
          guests: people.map(({ userId, fullName }) => ({
            userId,
            name: fullName,
            ticket: payments.find((payment) => payment.userId === userId)?.ticket ?? null,
          })),
        }
      })
    )
  },
})

/** A hangout still in the queue. Null when someone got there first. */
async function findWaitingOuting(ctx: MutationCtx, id: Id<"outings">) {
  const outing = await ctx.db.get("outings", id)
  return outing?.status === "pending" && outing.hostId ? { outing, hostId: outing.hostId } : null
}

export const approveHangout = mutation({
  args: { id: v.id("outings") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const me = await requireTeam(ctx)
    const found = await findWaitingOuting(ctx, id)
    if (found === null) return null
    const { outing, hostId } = found
    if (outing.startsAt <= Date.now()) fail("The start time has passed")
    await ctx.db.patch("outings", id, { status: "upcoming" })
    await addNews(ctx, { userId: found.hostId, kind: "approved", outingId: id })
    await notify(ctx, { kind: "outingNews", outingId: id, news: "approved" })
    await scheduleReminder(ctx, outing)
    await log(ctx, me.userId, hostId, `Approved a hangout: ${outing.title}`)
    return null
  },
})

/** Sends it back with the reason, so the host can change it. */
export const declineHangout = mutation({
  args: {
    id: v.id("outings"),
    reason: v.union(...OUTING_REASONS.map(({ id }) => v.literal(id))),
  },
  returns: v.null(),
  handler: async (ctx, { id, reason }) => {
    const me = await requireTeam(ctx)
    const found = await findWaitingOuting(ctx, id)
    if (found === null) return null
    const { label, message } = OUTING_REASONS.find((item) => item.id === reason)!
    await ctx.db.patch("outings", id, { status: "declined", note: message })
    await addNews(ctx, { userId: found.hostId, kind: "declined", outingId: id })
    await notify(ctx, { kind: "outingNews", outingId: id, news: "declined" })
    await log(ctx, me.userId, found.hostId, `Turned down a hangout: ${label}`)
    return null
  },
})

/** Reports waiting for an answer, oldest first. */
export const reports = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("reports"),
      sentAt: v.number(),
      reason: v.string(),
      details: v.string(),
      reporterName: v.string(),
      message: v.union(v.null(), v.object({
          body: v.string(),
          voice: v.union(v.null(), v.object({ url: v.union(v.string(), v.null()), seconds: v.number() })),
          canRemove: v.boolean(),
        })),
      person: v.union(
        v.null(), // They deleted their account
        v.object({
          userId: v.id("users"),
          name: v.string(),
          age: v.number(),
          photoUrls: v.array(v.string()),
          isClosed: v.boolean(),
          isYou: v.boolean(),
        })
      ),
    })
  ),
  handler: async (ctx) => {
    const me = await requireTeam(ctx)
    const open = await ctx.db
      .query("reports")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .take(MOST_SHOWN)
    return await Promise.all(
      open.map(async (report) => {
        const person = await findProfile(ctx, report.reportedId)
        const reporter = report.reporterId && (await findProfile(ctx, report.reporterId))
        const { message } = report
        const sent = message?.messageId ? await ctx.db.get("messages", message.messageId) : null
        const urls = await Promise.all(
          (person ? allPhotoIds(person) : []).map((id) => ctx.storage.getUrl(id))
        )
        return {
          _id: report._id,
          sentAt: report._creationTime,
          reason: reasonLabel(report.reason),
          details: report.details,
          reporterName:
            report.reporterId === null
              ? "Bondii's word check"
              : (reporter?.fullName ?? "A former member"),
          message: message
            ? {
                body: message.body,
                voice: message.voice
                  ? {
                      url: await ctx.storage.getUrl(message.voice.storageId),
                      seconds: message.voice.seconds,
                    }
                  : null,
                canRemove: sent !== null && !sent.removed,
              }
            : null,
          person: person && {
            userId: person.userId,
            name: person.fullName,
            age: ageOn(person.birthDate, Date.now()),
            photoUrls: urls.filter((url) => url !== null),
            isClosed: person.closed !== undefined,
            isYou: person.userId === me.userId,
          },
        }
      })
    )
  },
})

export const resolveReport = mutation({
  args: { reportId: v.id("reports") },
  returns: v.null(),
  handler: async (ctx, { reportId }) => {
    const me = await requireTeam(ctx)
    const report = await ctx.db.get("reports", reportId)
    if (report === null || report.status === "resolved") return null
    await ctx.db.patch("reports", reportId, { status: "resolved" })
    await releaseVoice(ctx, report)
    await log(ctx, me.userId, report.reportedId, "Marked a report as done")
    return null
  },
})

/** Takes the reported message down for everyone. The report keeps its copy. */
export const removeReportedMessage = mutation({
  args: { reportId: v.id("reports") },
  returns: v.null(),
  handler: async (ctx, { reportId }) => {
    const me = await requireTeam(ctx)
    const report = await ctx.db.get("reports", reportId)
    const messageId = report?.message?.messageId
    const message = messageId ? await ctx.db.get("messages", messageId) : null
    if (report === null || message === null) fail("That message is already gone")
    await ctx.db.patch("messages", message._id, { removed: true })
    const room = await ctx.db.get("rooms", message.roomId)
    if (room?.lastMessage?.messageId === message._id) {
      await ctx.db.patch("rooms", room._id, { lastMessage: undefined })
    }
    await log(ctx, me.userId, report.reportedId, "Removed a message")
    return null
  },
})

/** Messages to the team that nobody has answered, oldest first. */
export const helpRequests = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("helpRequests"),
      sentAt: v.number(),
      topic: v.string(),
      body: v.string(),
      person: v.object({ userId: v.id("users"), name: v.string(), isClosed: v.boolean() }),
    })
  ),
  handler: async (ctx) => {
    await requireTeam(ctx)
    const list = await Promise.all(
      (await waitingHelp(ctx)).map(async ({ _id, _creationTime, topic, body, userId }) => {
        const profile = await findProfile(ctx, userId)
        return (
          profile && {
            _id,
            sentAt: _creationTime,
            topic: HELP_TOPICS.find(({ id }) => id === topic)?.label ?? "Something else",
            body,
            person: { userId, name: profile.fullName, isClosed: profile.closed !== undefined },
          }
        )
      })
    )
    return list.filter((request) => request !== null)
  },
})

/** Answers someone, or closes their message when there is nothing to say. */
export const answerHelp = mutation({
  args: { id: v.id("helpRequests"), reply: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const me = await requireTeam(ctx)
    const reply = args.reply?.trim()
    if (reply === "") fail("Write a reply first")
    if (reply && reply.length > MAX_HELP_LENGTH) {
      fail(`Keep your reply under ${MAX_HELP_LENGTH} characters`)
    }
    const request = await ctx.db.get("helpRequests", args.id)
    if (request === null) fail("That message is gone")
    if (request.status === "answered") fail("Someone on the team already dealt with this")
    await ctx.db.patch("helpRequests", args.id, { status: "answered", reply, isUnread: !!reply })
    if (reply) await notify(ctx, { kind: "helpReply", requestId: args.id })
    const action = reply ? "Answered a message" : "Closed a message without a reply"
    await log(ctx, me.userId, request.userId, action)
    return null
  },
})

export const closeAccount = mutation({
  args: {
    userId: v.id("users"),
    reason: v.string(), // One of the report reasons
    reportId: v.optional(v.id("reports")), // Marked as done at the same time
  },
  returns: v.null(),
  handler: async (ctx, { userId, reason, reportId }) => {
    const me = await requireTeam(ctx)
    if (userId === me.userId) fail("You can't close your own account here")
    const profile = await findProfile(ctx, userId)
    if (profile === null) fail("That person has no profile")
    if (!profile.closed) {
      await moderation.closeAccount(ctx, userId, reasonLabel(reason))
      await log(ctx, me.userId, userId, `Closed the account: ${reasonLabel(reason)}`)
    }
    const report = reportId ? await ctx.db.get("reports", reportId) : null
    if (report?.reportedId === userId) {
      await ctx.db.patch("reports", report._id, { status: "resolved" })
      await releaseVoice(ctx, report)
    }
    return null
  },
})

export const reopenAccount = mutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const me = await requireTeam(ctx)
    const profile = await findProfile(ctx, userId)
    if (profile === null) fail("That person has no profile")
    if (!profile.closed) return null
    await moderation.reopenAccount(ctx, userId)
    await log(ctx, me.userId, userId, "Reopened the account")
    return null
  },
})

/** Accounts the team or Bondii closed, latest first. */
export const closedAccounts = query({
  args: {},
  returns: v.array(
    v.object({ userId: v.id("users"), name: v.string(), reason: v.string(), closedAt: v.number() })
  ),
  handler: async (ctx) => {
    await requireTeam(ctx)
    const profiles = await ctx.db
      .query("profiles")
      .withIndex("by_closed_at", (q) => q.gt("closed.at", 0))
      .order("desc")
      .take(MOST_SHOWN)
    return profiles.flatMap(({ userId, fullName, closed }) =>
      closed ? { userId, name: fullName, reason: closed.reason, closedAt: closed.at } : []
    )
  },
})

/** Puts a member on the team. Internal, so only the command line can run it. */
export const add = internalMutation({
  args: { email: v.string() },
  returns: v.string(),
  handler: async (ctx, { email }) => {
    const found = await ctx.runMutation(components.authEmail.verifiedEmails.lookupEmail, { email })
    const userId = found.success ? ctx.db.normalizeId("users", found.userId) : null
    const profile = userId && (await findProfile(ctx, userId))
    if (!profile) return "Nobody with that email has finished signing up"
    const existing = await ctx.db
      .query("team")
      .withIndex("by_user", (q) => q.eq("userId", profile.userId))
      .unique()
    if (existing !== null) return "They are on the team already"
    await ctx.db.insert("team", { userId: profile.userId })
    return "Added to the team"
  },
})

export const remove = internalMutation({
  args: { email: v.string() },
  returns: v.string(),
  handler: async (ctx, { email }) => {
    const found = await ctx.runMutation(components.authEmail.verifiedEmails.lookupEmail, { email })
    const userId = found.success ? ctx.db.normalizeId("users", found.userId) : null
    const row =
      userId &&
      (await ctx.db
        .query("team")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique())
    if (!row) return "They are not on the team"
    await ctx.db.delete("team", row._id)
    return "Removed from the team"
  },
})
