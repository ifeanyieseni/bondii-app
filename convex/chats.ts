import { paginationOptsValidator, paginationResultValidator } from "convex/server"
import { v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { chatCard, chatCardFor } from "./model/game"
import { giftId } from "./model/gifts"
import { limitTo } from "./model/limits"
import { postMessage } from "./model/messages"
import { closeForWords, numbersOpenAt, refusePhoneNumber } from "./model/moderation"
import { isOnlineFor } from "./model/online"
import { findVisible, likeEachOther } from "./model/people"
import { mainPhotoUrl } from "./model/photos"
import { findMyRoom, requireChat } from "./model/rooms"
import { MAX_MESSAGE_LENGTH } from "../lib/chat-rules"
import { firstName } from "../lib/people"

const MOST_CHATS = 200
const roomKind = v.union(v.literal("community"), v.literal("hangout"), v.literal("direct"))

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

/** Your communities, hangouts and one-to-one chats, latest first. */
export const list = query({
  args: {},
  returns: v.array(
    v.object({
      roomId: v.id("rooms"),
      kind: roomKind,
      name: v.string(),
      photoUrl: v.union(v.string(), v.null()),
      isOnline: v.boolean(), // The other person, in a one-to-one chat
      unread: v.number(),
      preview: v.union(v.string(), v.null()),
      lastMessageAt: v.union(v.number(), v.null()),
    })
  ),
  handler: async (ctx) => {
    const me = await requireMember(ctx)
    const chats = await Promise.all(
      (await myRooms(ctx, me.userId)).map(async (mine) => {
        const { room, membership, other, name } = mine
        const last = room.lastMessage
        // A blocked or closed person's words don't show up here either.
        const author = last ? await findVisible(ctx, me.userId, last.userId) : null
        const from = author?.userId === me.userId ? "You" : author && firstName(author.fullName)
        const isPlain = room.kind === "direct" && from !== "You"
        const chat = {
          roomId: room._id,
          kind: room.kind,
          name,
          photoUrl: other && (await mainPhotoUrl(ctx, other)),
          isOnline: await isOnlineFor(ctx, me.userId, other),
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
      kind: roomKind,
      name: v.string(),
      photoUrl: v.union(v.string(), v.null()),
      isOnline: v.boolean(), // The other person, in a one-to-one chat
      personId: v.union(v.id("users"), v.null()),
      outingId: v.union(v.id("outings"), v.null()),
      memberCount: v.union(v.number(), v.null()),
      messageCount: v.number(),
      canSend: v.boolean(),
      isPaused: v.boolean(), // The other person is taking a break
      numbersOpenAt: v.union(v.number(), v.null()), // Null once phone numbers may be shared
    })
  ),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx)
    const id = ctx.db.normalizeId("rooms", args.id)
    const mine = id === null ? null : await findMyRoom(ctx, me.userId, id)
    if (mine === null) return null
    const { room, other, outingId, name, memberCount } = mine
    return {
      roomId: room._id,
      kind: room.kind,
      name,
      photoUrl: other && (await mainPhotoUrl(ctx, other)),
      isOnline: await isOnlineFor(ctx, me.userId, other),
      personId: other?.userId ?? null,
      outingId,
      memberCount,
      messageCount: room.messageCount,
      canSend: other === null || (await likeEachOther(ctx, me.userId, other.userId)),
      isPaused: other?.pausedAt !== undefined,
      numbersOpenAt:
        room.kind === "direct" && Date.now() < numbersOpenAt(room) ? numbersOpenAt(room) : null,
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
      voice: v.union(v.null(), v.object({ url: v.union(v.string(), v.null()), seconds: v.number() })),
      gift: v.union(giftId, v.null()),
      card: v.union(chatCard, v.null()), // Set when the message is a question from the game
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
      return author && !message.removed ? { message, author } : []
    })
    const messages = await Promise.all(
      page.map(async ({ message, author }) => ({
        _id: message._id,
        body: message.body,
        sentAt: message._creationTime,
        isMine: message.userId === me.userId,
        voice: message.voice
          ? { url: await ctx.storage.getUrl(message.voice.storageId), seconds: message.voice.seconds }
          : null,
        gift: message.gift ?? null,
        card: await chatCardFor(ctx, message, me.userId),
        author,
      }))
    )
    return { ...result, page: messages }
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
    const { room, membership } = await requireChat(ctx, me.userId, args.roomId)
    const body = args.body.trim()
    if (!body) fail("Type a message first")
    if (body.length > MAX_MESSAGE_LENGTH) {
      fail(`Keep each message under ${MAX_MESSAGE_LENGTH} characters`)
    }
    await limitTo(ctx, "sendMessage", me.userId)

    if (await closeForWords(ctx, me.userId, room._id, body)) return "closed"
    await refusePhoneNumber(ctx, me.userId, room, body)
    await postMessage(ctx, { room, membership }, { body })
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
