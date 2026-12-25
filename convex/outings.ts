import { paginationOptsValidator, paginationResultValidator } from "convex/server"
import { v } from "convex/values"
import { internal } from "./_generated/api"
import type { Doc } from "./_generated/dataModel"
import { internalMutation, query, type MutationCtx } from "./_generated/server"
import { requireMember } from "./model/access"

const outingView = v.object({
  _id: v.id("outings"),
  title: v.string(),
  description: v.string(),
  category: v.string(),
  startsAt: v.number(),
  endsAt: v.number(),
  area: v.string(),
  priceKobo: v.number(),
  spotsTotal: v.number(),
  spotsLeft: v.number(),
  imageUrl: v.union(v.string(), v.null()),
})

/** What any member may see. The exact meeting point is left out on purpose. */
function toView(outing: Doc<"outings">) {
  return {
    _id: outing._id,
    title: outing.title,
    description: outing.description,
    category: outing.category,
    startsAt: outing.startsAt,
    endsAt: outing.endsAt,
    area: outing.area,
    priceKobo: outing.priceKobo,
    spotsTotal: outing.spotsTotal,
    spotsLeft: Math.max(0, outing.spotsTotal - outing.spotsTaken),
    imageUrl: outing.imageUrl ?? null,
  }
}

/** Outings that have not started, soonest first. */
export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(outingView),
  handler: async (ctx, args) => {
    await requireMember(ctx)
    const result = await ctx.db
      .query("outings")
      .withIndex("by_status_and_start", (q) => q.eq("status", "upcoming"))
      .paginate(args.paginationOpts)
    return { ...result, page: result.page.map(toView) }
  },
})

/** One upcoming outing, or null when it is over or the link is wrong. */
export const get = query({
  args: { id: v.string() },
  returns: v.union(v.null(), outingView),
  handler: async (ctx, args) => {
    await requireMember(ctx)
    const id = ctx.db.normalizeId("outings", args.id)
    const outing = id === null ? null : await ctx.db.get("outings", id)
    return outing?.status === "upcoming" ? toView(outing) : null
  },
})

const newOuting = {
  title: v.string(),
  description: v.string(),
  category: v.string(),
  startsAt: v.string(), // With a time zone, such as 2027-02-14T16:00:00+01:00
  endsAt: v.string(),
  area: v.string(),
  meetingPoint: v.string(),
  priceKobo: v.number(),
  spotsTotal: v.number(),
  imageUrl: v.optional(v.string()),
}

/**
 * Adds an outing. Internal, so only the Bondii team can run it, from the Convex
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

async function scheduleClose(ctx: MutationCtx, id: Doc<"outings">["_id"], startsAt: number) {
  await ctx.scheduler.runAt(startsAt, internal.outings.close, { id })
}

/** Takes an outing off the list once it starts. Safe to run more than once. */
export const close = internalMutation({
  args: { id: v.id("outings") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    const outing = await ctx.db.get("outings", id)
    if (outing === null || outing.status === "past") return null
    // Someone may have moved it to a later time since this was scheduled.
    if (outing.startsAt > Date.now()) await scheduleClose(ctx, id, outing.startsAt)
    else await ctx.db.patch("outings", id, { status: "past" })
    return null
  },
})
