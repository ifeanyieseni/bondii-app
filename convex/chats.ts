import { paginationOptsValidator, paginationResultValidator } from "convex/server"
import { v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { limitTo } from "./model/limits"
import { closeAccount } from "./model/moderation"
import { notify } from "./model/notify"
import { findVisible, likeEachOther } from "./model/people"
import { mainPhotoUrl } from "./model/photos"
import { findMyRoom } from "./model/rooms"
import { isExplicit, isSuggestive, MAX_MESSAGE_LENGTH } from "../lib/chat-rules"
import { firstName } from "../lib/people"

const MOST_CHATS = 200
const PREVIEW_LENGTH = 120

async function myRooms(ctx: QueryCtx, viewerId: Id<"users">) {
  const memberships = await ctx.db
    .query("roomMembers")
    .withIndex("by_user", (q) => q.eq("userId", viewerId))
    .order("desc")
    .take(MOST_CHATS)
  const rooms = await Promise.all(
    memberships.map(({ roomId }) => findMyRoom(ctx, viewerId, roomId))
  )
  return rooms.filter((room) => room !== null)
}

const unreadIn = ({ room, membership }: { room: Doc<"rooms">; membership: Doc<"roomMembers"> }) =>
  Math.max(0, room.messageCount - membership.readCount)

/** Your communities and one-to-one chats, latest first. */
export const list = query({
  args: {},
  returns: v.array(
    v.object({
      roomId: v.id("rooms"),
      kind: v.union(v.literal("community"), v.literal("direct")),
      name: v.string(),
      photoUrl: v.union(v.string(), v.null()),
      unread: v.number(),
      preview: v.union(v.string(), v.null()),
      lastMessageAt: v.union(v.number(), v.null()),
    })
  ),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    const chats = await Promise.all(
      (await myRooms(ctx, me.userId)).map(async (mine) => {
        const { room, membership, other } = mine
        const last = room.lastMessage
        // A blocked or closed person's words don't show up here either.
        const author = last ? await findVisible(ctx, me.userId, last.userId) : null
        const from = author?.userId === me.userId ? "You" : author && firstName(author.fullName)
        const isPlain = room.kind === "direct" && from !== "You"
        const chat = {
          roomId: room._id,
          kind: room.kind,
          name: room.kind === "community" ? room.name : firstName(other!.fullName),
          photoUrl: other && (await mainPhotoUrl(ctx, other)),
          unread: unreadIn(mine),
          preview: last && from ? (isPlain ? last.preview : `${from}: ${last.preview}`) : null,
          lastMessageAt: last?.at ?? null,
        }
        return { chat, sortAt: last?.at ?? membership._creationTime }
      })
    )
    chats.sort((a, b) => b.sortAt - a.sortAt)
    return chats.map(({ chat }) => chat)
  },
})

/** How many of your chats have something new. */
export const unreadChats = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    return (await myRooms(ctx, me.userId)).filter((mine) => unreadIn(mine) > 0).length
  },
})

/** The top of a chat, or null when it isn't yours or is gone. */
export const get = query({
  args: { id: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      roomId: v.id("rooms"),
      kind: v.union(v.literal("community"), v.literal("direct")),
      name: v.string(),
      photoUrl: v.union(v.string(), v.null()),
      personId: v.union(v.id("users"), v.null()),
      memberCount: v.union(v.number(), v.null()),
      messageCount: v.number(),
      canSend: v.boolean(),
    })
  ),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx)
    const id = ctx.db.normalizeId("rooms", args.id)
    const mine = id === null ? null : await findMyRoom(ctx, me.userId, id)
    if (mine === null) return null
    const { room, other } = mine
    return {
      roomId: room._id,
      kind: room.kind,
      name: room.kind === "community" ? room.name : firstName(other!.fullName),
      photoUrl: other && (await mainPhotoUrl(ctx, other)),
      personId: other?.userId ?? null,
      memberCount: room.kind === "community" ? room.memberCount : null,
      messageCount: room.messageCount,
      canSend: other === null || (await likeEachOther(ctx, me.userId, other.userId)),
    }
  },
})

/** Messages in one of your chats, newest first. */
export const messages = query({
  args: { roomId: v.id("rooms"), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      _id: v.id("messages"),
      body: v.string(),
      sentAt: v.number(),
      isMine: v.boolean(),
      author: v.object({
        userId: v.id("users"),
        name: v.string(),
        photoUrl: v.union(v.string(), v.null()),
      }),
    })
  ),
  handler: async (ctx, { roomId, paginationOpts }) => {
    const me = await requireMember(ctx)
    if ((await findMyRoom(ctx, me.userId, roomId)) === null) fail("This chat isn't available")
    const result = await ctx.db
      .query("messages")
      .withIndex("by_room", (q) => q.eq("roomId", roomId))
      .order("desc")
      .paginate(paginationOpts)

    const authors = new Map(
      await Promise.all(
        [...new Set(result.page.map((message) => message.userId))].map(async (userId) => {
          const profile = await findVisible(ctx, me.userId, userId)
          const author = profile && {
            userId,
            name: firstName(profile.fullName),
            photoUrl: await mainPhotoUrl(ctx, profile),
          }
          return [userId, author] as const
        })
      )
    )
    const page = result.page.flatMap((message) => {
      const author = authors.get(message.userId)
      if (!author || message.removed) return []
      return {
        _id: message._id,
        body: message.body,
        sentAt: message._creationTime,
        isMine: message.userId === me.userId,
        author,
      }
    })
    return { ...result, page }
  },
})

/**
 * Sends a message. An explicit one is never delivered: the account closes at once
 * and the team gets a report, so a mistake can be put right.
 */
export const send = mutation({
  args: { roomId: v.id("rooms"), body: v.string() },
  returns: v.union(v.literal("sent"), v.literal("closed")),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx)
    const mine = await findMyRoom(ctx, me.userId, args.roomId)
    if (mine === null) fail("This chat isn't available")
    const { room, membership, other } = mine
    if (other !== null && !(await likeEachOther(ctx, me.userId, other.userId))) {
      fail("You can chat again when you both like each other")
    }
    const body = args.body.trim()
    if (!body) fail("Type a message first")
    if (body.length > MAX_MESSAGE_LENGTH) {
      fail(`Keep each message under ${MAX_MESSAGE_LENGTH} characters`)
    }
    await limitTo(ctx, "sendMessage", me.userId)

    if (isExplicit(body)) {
      await ctx.db.insert("reports", {
        reporterId: null,
        reportedId: me.userId,
        reason: "sexual",
        details: "Stopped before anyone saw it. The account was closed automatically.",
        message: { roomId: room._id, body },
        status: "open",
      })
      await notify(ctx, { kind: "report" })
      await closeAccount(ctx, me.userId, "Sexual content in a message")
      return "closed"
    }
    if (isSuggestive(body)) {
      fail("Not sent. Bondii is no place for sexual talk, so please say it another way")
    }

    const messageId = await ctx.db.insert("messages", { roomId: room._id, userId: me.userId, body })
    const messageCount = room.messageCount + 1
    await ctx.db.patch("rooms", room._id, {
      messageCount,
      lastMessage: {
        messageId,
        userId: me.userId,
        preview: body.slice(0, PREVIEW_LENGTH),
        at: Date.now(),
      },
    })
    await ctx.db.patch("roomMembers", membership._id, { readCount: messageCount })
    await notify(ctx, { kind: "message", messageId, number: messageCount })
    return "sent"
  },
})

export const markRead = mutation({
  args: { roomId: v.id("rooms") },
  returns: v.null(),
  handler: async (ctx, { roomId }) => {
    const me = await requireMember(ctx)
    const mine = await findMyRoom(ctx, me.userId, roomId)
    if (mine !== null && unreadIn(mine) > 0) {
      await ctx.db.patch("roomMembers", mine.membership._id, { readCount: mine.room.messageCount })
    }
    return null
  },
})
