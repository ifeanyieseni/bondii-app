import { paginationOptsValidator, paginationResultValidator } from "convex/server"
import { v } from "convex/values"
import { internalMutation, mutation, query } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { limitTo } from "./model/limits"
import { findVisible, personCard, toCard } from "./model/people"
import { findMembership, type Community } from "./model/rooms"

const MOST_COMMUNITIES = 100

const communityView = v.object({
  _id: v.id("rooms"),
  name: v.string(),
  description: v.string(),
  topic: v.string(),
  memberCount: v.number(),
  isMember: v.boolean(),
})

const toView = (room: Community, isMember: boolean) => ({
  _id: room._id,
  name: room.name,
  description: room.description,
  topic: room.topic,
  memberCount: room.memberCount,
  isMember,
})

/** Every community, in the order they were added. */
export const list = query({
  args: {},
  returns: v.array(communityView),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    const rooms = await ctx.db
      .query("rooms")
      .withIndex("by_kind", (q) => q.eq("kind", "community"))
      .take(MOST_COMMUNITIES)
    return await Promise.all(
      rooms
        .filter((room) => room.kind === "community")
        .map(async (room) => toView(room, (await findMembership(ctx, room._id, me.userId)) !== null))
    )
  },
})

/** One community, or null when the link is wrong. */
export const get = query({
  args: { id: v.string() },
  returns: v.union(v.null(), communityView),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx)
    const id = ctx.db.normalizeId("rooms", args.id)
    const room = id === null ? null : await ctx.db.get("rooms", id)
    if (room?.kind !== "community") return null
    return toView(room, (await findMembership(ctx, room._id, me.userId)) !== null)
  },
})

/** Who is in a community. Only its members can see this. */
export const members = query({
  args: { roomId: v.id("rooms"), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(personCard),
  handler: async (ctx, { roomId, paginationOpts }) => {
    const me = await requireMember(ctx)
    const room = await ctx.db.get("rooms", roomId)
    const membership = await findMembership(ctx, roomId, me.userId)
    if (room?.kind !== "community" || membership === null) fail("Join this community first")
    const result = await ctx.db
      .query("roomMembers")
      .withIndex("by_room_and_user", (q) => q.eq("roomId", roomId))
      .paginate(paginationOpts)
    const page = []
    for (const { userId } of result.page) {
      const profile = await findVisible(ctx, me.userId, userId)
      if (profile !== null) page.push(await toCard(ctx, profile))
    }
    return { ...result, page }
  },
})

export const join = mutation({
  args: { roomId: v.id("rooms") },
  returns: v.null(),
  handler: async (ctx, { roomId }) => {
    const me = await requireMember(ctx)
    const room = await ctx.db.get("rooms", roomId)
    if (room?.kind !== "community") fail("This community isn't available")
    if ((await findMembership(ctx, roomId, me.userId)) !== null) return null
    await limitTo(ctx, "joinCommunity", me.userId)
    // Older messages can be read, but only new ones count as unread.
    await ctx.db.insert("roomMembers", { roomId, userId: me.userId, readCount: room.messageCount })
    await ctx.db.patch("rooms", roomId, { memberCount: room.memberCount + 1 })
    return null
  },
})

export const leave = mutation({
  args: { roomId: v.id("rooms") },
  returns: v.null(),
  handler: async (ctx, { roomId }) => {
    const me = await requireMember(ctx)
    const room = await ctx.db.get("rooms", roomId)
    if (room?.kind !== "community") fail("This community isn't available")
    const membership = await findMembership(ctx, roomId, me.userId)
    if (membership === null) return null
    await ctx.db.delete("roomMembers", membership._id)
    await ctx.db.patch("rooms", roomId, { memberCount: room.memberCount - 1 })
    return null
  },
})

const newCommunity = { name: v.string(), description: v.string(), topic: v.string() }

/** Adds a community. Internal, so only the Bondii team can run it. */
export const create = internalMutation({
  args: newCommunity,
  returns: v.id("rooms"),
  handler: async (ctx, args) => {
    const text = {
      name: args.name.trim(),
      description: args.description.trim(),
      topic: args.topic.trim(),
    }
    for (const [name, value] of Object.entries(text)) {
      if (!value) throw new Error(`${name} is empty`)
    }
    return await ctx.db.insert("rooms", {
      kind: "community",
      ...text,
      memberCount: 0,
      messageCount: 0,
    })
  },
})

const STARTERS = [
  {
    name: "Welcome to Bondii",
    topic: "Everyone",
    description: "New here? Say hello, tell us your city, and ask anything about how Bondii works.",
  },
  {
    name: "Prayer and encouragement",
    topic: "Faith",
    description: "Share prayer requests and good news. What is shared here stays here.",
  },
  {
    name: "Picnics and hangouts",
    topic: "Outings",
    description: "Suggest a place, find people to go with, and plan a day out together.",
  },
  {
    name: "Single and serious",
    topic: "Relationships",
    description: "Honest talk about dating with faith, getting to know someone, and marriage.",
  },
  {
    name: "Books and Bible study",
    topic: "Learning",
    description: "Read together and talk about what you are learning.",
  },
]

/** Opens the first communities. Running it again adds nothing. */
export const addStarters = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const existing = await ctx.db
      .query("rooms")
      .withIndex("by_kind", (q) => q.eq("kind", "community"))
      .first()
    if (existing !== null) return "There are communities already"
    for (const starter of STARTERS) {
      await ctx.db.insert("rooms", {
        kind: "community",
        ...starter,
        memberCount: 0,
        messageCount: 0,
      })
    }
    return `Added ${STARTERS.length} communities`
  },
})
