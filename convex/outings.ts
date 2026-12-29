import { paginationOptsValidator, paginationResultValidator } from "convex/server"
import { v } from "convex/values"
import type { Doc } from "./_generated/dataModel"
import { internalMutation, mutation, query } from "./_generated/server"
import { fail, isTeam, requireMember, requireNotPaused } from "./model/access"
import { limitTo } from "./model/limits"
import { notify } from "./model/notify"
import {
  addGuest,
  cancelOuting,
  canStillRefund,
  eraseOuting,
  findMyOuting,
  findOpening,
  goingTo,
  isOpenTo,
  leaveOuting,
  outingsBy,
  outingsOf,
  outingView,
  requirePhoto,
  scheduleClose,
  toView,
} from "./model/outings"
import { findPayment, isRefundable, priceFor } from "./model/payments"
import { claimPicture, deletePhoto } from "./model/photos"
import { findVisible, hasBlocked, personCard, toCard } from "./model/people"
import { readPlan } from "./model/plans"
import { findMembership } from "./model/rooms"
import { LATE_NOTE, MAX_ACTIVE, outingRules, STATES } from "../lib/outing-rules"

const MOST_PEOPLE = 100

/** Hangouts that have not started, soonest first. In your state only, if you ask. */
export const list = query({
  args: { paginationOpts: paginationOptsValidator, nearMe: v.optional(v.boolean()) },
  returns: paginationResultValidator(outingView),
  handler: async (ctx, { paginationOpts, nearMe }) => {
    const me = await requireMember(ctx)
    const outings = nearMe
      ? ctx.db
          .query("outings")
          .withIndex("by_status_and_region_and_start", (q) =>
            q.eq("status", "upcoming").eq("region", me.region)
          )
      : ctx.db.query("outings").withIndex("by_status_and_start", (q) => q.eq("status", "upcoming"))
    const result = await outings.paginate(paginationOpts)
    const page = []
    for (const outing of result.page) {
      if (!(await isOpenTo(ctx, me.userId, outing))) continue
      const isGoing = (await findMembership(ctx, outing.roomId, me.userId)) !== null
      page.push(await toView(ctx, outing, me.userId, isGoing))
    }
    return { ...result, page }
  },
})

/** Still worth a place under "Your hangouts". */
const isCurrent = ({ status, endsAt }: Doc<"outings">) =>
  (status !== "past" && status !== "cancelled") || endsAt > Date.now()

/** The hangouts you host or joined, soonest first. */
export const mine = query({
  args: {},
  returns: v.array(outingView),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    const outings = (await outingsOf(ctx, me.userId)).map(({ outing }) => outing).filter(isCurrent)
    outings.sort((a, b) => a.startsAt - b.startsAt)
    return await Promise.all(outings.map((outing) => toView(ctx, outing, me.userId, true)))
  },
})

/** One hangout, or null when it isn't open to you or the link is wrong. */
export const get = query({
  args: { id: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      ...outingView.fields,
      meetingPoint: v.union(v.string(), v.null()), // Null until you join
      chatId: v.union(v.id("rooms"), v.null()), // Null until you join, and before it is approved
      hasPhoto: v.boolean(), // Uploaded, so show all of it
      note: v.union(v.string(), v.null()), // Why the team turned it down
      yourPriceKobo: v.number(), // Less than priceKobo with Premium
      // What you paid. You keep the ticket if you left too late for a refund.
      ticket: v.union(
        v.null(),
        v.object({
          code: v.string(),
          paidKobo: v.number(),
          refundedAt: v.union(v.number(), v.null()),
        })
      ),
      canCancel: v.boolean(),
      hasSomeoneYouBlocked: v.boolean(),
    })
  ),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx)
    const id = ctx.db.normalizeId("outings", args.id)
    const mine = id === null ? null : await findMyOuting(ctx, me, id)
    if (mine === null) return null
    const { outing, membership } = mine
    const isGoing = membership !== null
    const isApproved = outing.status !== "pending" && outing.status !== "declined"
    const payment = outing.priceKobo > 0 ? await findPayment(ctx, outing._id, me.userId) : null
    const people = outing.status === "upcoming" ? await goingTo(ctx, outing, MOST_PEOPLE) : []
    const blocked = await Promise.all(
      people.map(({ userId }) => hasBlocked(ctx, me.userId, userId))
    )
    return {
      ...(await toView(ctx, outing, me.userId, isGoing)),
      meetingPoint: isGoing ? outing.meetingPoint : null,
      chatId: isGoing && isApproved ? outing.roomId : null,
      hasPhoto: outing.photoId !== undefined,
      note: outing.note ?? null,
      yourPriceKobo: await priceFor(ctx, outing, me.userId),
      ticket: payment && {
        code: payment.ticket,
        paidKobo: payment.amountKobo,
        refundedAt: payment.refundedAt ?? null,
      },
      canCancel:
        outing.hostId === me.userId
          ? outing.status !== "past" && outing.status !== "cancelled"
          : (outing.status === "upcoming" || canStillRefund(outing)) && (await isTeam(ctx, me)),
      hasSomeoneYouBlocked: blocked.includes(true),
    }
  },
})

/** Who is going. Empty for anyone who isn't going themselves. */
export const people = query({
  args: { id: v.id("outings") },
  returns: v.array(personCard),
  handler: async (ctx, { id }) => {
    const me = await requireMember(ctx)
    const mine = await findMyOuting(ctx, me, id)
    // Not an error, because the page may still be open when someone leaves or is blocked.
    if (mine === null || mine.membership === null) return []
    const profiles = await Promise.all(
      (await goingTo(ctx, mine.outing, MOST_PEOPLE)).map(({ userId }) =>
        findVisible(ctx, me.userId, userId)
      )
    )
    return await Promise.all(
      profiles.filter((profile) => profile !== null).map((profile) => toCard(ctx, profile))
    )
  },
})

/**
 * Sends a hangout to the team, who check it before anyone else can see it. With an
 * id, it changes one they turned down. Nothing can be changed while it waits or
 * after it is approved, so what people join is what the team saw.
 */
export const propose = mutation({
  args: {
    id: v.optional(v.id("outings")),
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
    // A new picture, null to go without one, or left out to keep the one it has.
    photoId: v.optional(v.union(v.id("_storage"), v.null())),
  },
  returns: v.id("outings"),
  handler: async (ctx, { id, photoId, ...answers }) => {
    const me = await requireMember(ctx)
    requireNotPaused(me)
    requirePhoto(me)
    const plan = readPlan(outingRules, answers)
    await limitTo(ctx, "proposeOuting", me.userId)

    const waiting = await outingsBy(ctx, me.userId, "pending")
    const comingUp = await outingsBy(ctx, me.userId, "upcoming")
    if (waiting.length + comingUp.length >= MAX_ACTIVE) {
      fail(`You can have ${MAX_ACTIVE} hangouts at a time. Wait for one to finish, or cancel one`)
    }

    const picture = photoId ? await claimPicture(ctx, photoId) : undefined
    const outing = { ...plan, ...picture, status: "pending" as const, note: undefined }
    let outingId = id
    if (outingId === undefined) {
      const roomId = await ctx.db.insert("rooms", { kind: "hangout", messageCount: 0 })
      await ctx.db.insert("roomMembers", { roomId, userId: me.userId, readCount: 0 })
      const rest = { hostId: me.userId, roomId, spotsTaken: 1 } // The host
      outingId = await ctx.db.insert("outings", { ...outing, ...rest })
    } else {
      const saved = await ctx.db.get("outings", outingId)
      if (saved?.hostId !== me.userId || saved.status !== "declined") {
        fail("This hangout can't be changed any more")
      }
      if (photoId === undefined && saved.photoId) outing.imageUrl = saved.imageUrl!
      else if (saved.photoId) await deletePhoto(ctx, saved.photoId)
      await ctx.db.patch("outings", outingId, {
        ...outing,
        photoId: photoId === undefined ? saved.photoId : picture?.photoId,
      })
    }
    await scheduleClose(ctx, outingId, plan.startsAt)
    // The team hears about the first one waiting, not about every one after it.
    const queue = await ctx.db
      .query("outings")
      .withIndex("by_status_and_start", (q) => q.eq("status", "pending"))
      .take(2)
    if (queue.length === 1) await notify(ctx, { kind: "outing" })
    return outingId
  },
})

/** For free ones. A paid one goes through payments.ts. */
export const join = mutation({
  args: { id: v.id("outings") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const me = await requireMember(ctx)
    const outing = await findOpening(ctx, me, id)
    if (outing === null) return null
    if (outing.priceKobo > 0) fail("You need a ticket for this hangout")
    await addGuest(ctx, outing, me.userId)
    return null
  },
})

/** Takes you out. Nothing happens when the page promised a refund and it is too late for one. */
export const leave = mutation({
  args: { id: v.id("outings"), withRefund: v.optional(v.boolean()) },
  returns: v.union(v.literal("left"), v.literal("refunds_ended")),
  handler: async (ctx, { id, withRefund }) => {
    const me = await requireMember(ctx)
    const mine = await findMyOuting(ctx, me, id)
    if (mine === null || mine.membership === null) return "left"
    if (mine.outing.hostId === me.userId) fail("You're the host, so cancel it instead")
    if (withRefund && !isRefundable(mine.outing)) return "refunds_ended"
    await leaveOuting(ctx, mine.outing, mine.membership)
    return "left"
  },
})

/** For the host, and for the team when something is wrong with a hangout. */
export const cancel = mutation({
  args: { id: v.id("outings") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const me = await requireMember(ctx)
    const mine = await findMyOuting(ctx, me, id)
    if (mine === null) fail("This hangout isn't available")
    const { outing, membership } = mine
    const isHost = outing.hostId === me.userId
    if (!isHost && !(await isTeam(ctx, me))) fail("Only the host can cancel this hangout")
    if (isHost && membership && (outing.status === "pending" || outing.status === "declined")) {
      await eraseOuting(ctx, outing, membership)
      return null
    }
    if (outing.status !== "upcoming" && !canStillRefund(outing)) fail("This hangout can't be cancelled any more")
    await cancelOuting(ctx, outing, me.userId)
    if (!isHost && outing.hostId) {
      await ctx.db.insert("teamLog", {
        teamUserId: me.userId,
        aboutId: outing.hostId,
        action: `Cancelled a hangout: ${outing.title}`,
      })
    }
    return null
  },
})

const newOuting = {
  title: v.string(),
  description: v.string(),
  category: v.string(),
  startsAt: v.string(), // With a time zone, such as 2027-02-14T16:00:00+01:00
  endsAt: v.string(),
  area: v.string(),
  region: v.string(),
  meetingPoint: v.string(),
  priceKobo: v.number(),
  spotsTotal: v.number(),
  imageUrl: v.optional(v.string()),
}

/**
 * Adds a hangout from Bondii itself. Internal, so only the Bondii team can run it, from the Convex
 * dashboard or the command line. Members can't reach it.
 */
export const create = internalMutation({
  args: newOuting,
  returns: v.id("outings"),
  handler: async (ctx, args) => {
    const text = {
      title: args.title.trim(),
      description: args.description.trim(),
      category: args.category.trim(),
      area: args.area.trim(),
      meetingPoint: args.meetingPoint.trim(),
    }
    for (const [name, value] of Object.entries(text)) {
      if (!value) throw new Error(`${name} is empty`)
    }
    if (!STATES.includes(args.region)) throw new Error("region must be a Nigerian state")
    const startsAt = parseTime(args.startsAt)
    const endsAt = parseTime(args.endsAt)
    if (startsAt <= Date.now()) throw new Error("startsAt must be in the future")
    if (endsAt <= startsAt) throw new Error("endsAt must be after startsAt")
    if (!Number.isSafeInteger(args.priceKobo) || args.priceKobo < 0) {
      throw new Error("priceKobo must be a whole number, 0 or more")
    }
    if (!Number.isSafeInteger(args.spotsTotal) || args.spotsTotal < 1) {
      throw new Error("spotsTotal must be a whole number, 1 or more")
    }
    // Next.js refuses to show pictures from sites it was not told about.
    if (args.imageUrl && !args.imageUrl.startsWith("https://images.unsplash.com/")) {
      throw new Error("imageUrl must start with https://images.unsplash.com/")
    }

    const id = await ctx.db.insert("outings", {
      ...text,
      roomId: await ctx.db.insert("rooms", { kind: "hangout", messageCount: 0 }),
      region: args.region,
      startsAt,
      endsAt,
      priceKobo: args.priceKobo,
      spotsTotal: args.spotsTotal,
      spotsTaken: 0,
      imageUrl: args.imageUrl,
      status: "upcoming",
    })
    await scheduleClose(ctx, id, startsAt)
    return id
  },
})

function parseTime(value: string) {
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error(`${value} needs a date, time and time zone, like 2027-02-14T16:00:00+01:00`)
  }
  return Date.parse(value)
}

/** Takes a hangout off the list once it starts. Safe to run more than once. */
export const close = internalMutation({
  args: { id: v.id("outings") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const outing = await ctx.db.get("outings", id)
    if (outing?.status !== "upcoming" && outing?.status !== "pending") return null
    // Someone may have moved it to a later time since this was scheduled.
    if (outing.startsAt > Date.now()) await scheduleClose(ctx, id, outing.startsAt)
    else if (outing.status === "upcoming") await ctx.db.patch("outings", id, { status: "past" })
    else await ctx.db.patch("outings", id, { status: "declined", note: LATE_NOTE })
    return null
  },
})
