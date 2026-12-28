import { v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, type QueryCtx } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { limitTo } from "./model/limits"
import { postMessage } from "./model/messages"
import { numbersOpenAt } from "./model/moderation"
import { requireChat } from "./model/rooms"
import { checkVoice } from "./model/voice"
import { formatDay } from "../lib/format-outing"
import { formatSeconds } from "../lib/voice-rules"

/**
 * Nobody can check what is said before it is heard. So voice notes stay between two people
 * who like each other, and open together with phone numbers.
 */
async function requireVoiceChat(ctx: QueryCtx, me: Doc<"profiles">, roomId: Id<"rooms">) {
  const mine = await requireChat(ctx, me.userId, roomId)
  if (mine.other === null) fail("Voice notes are only for private chats")
  if (Date.now() < numbersOpenAt(mine.room)) {
    fail(`Voice notes open here on ${formatDay(numbersOpenAt(mine.room))}`)
  }
  return mine
}

/** A one-off address for sending one recording. */
export const createUploadUrl = mutation({
  args: { roomId: v.id("rooms") },
  returns: v.string(),
  handler: async (ctx, { roomId }) => {
    const me = await requireMember(ctx)
    await requireVoiceChat(ctx, me, roomId)
    await limitTo(ctx, "sendVoice", me.userId)
    return await ctx.storage.generateUploadUrl()
  },
})

export const send = mutation({
  args: { roomId: v.id("rooms"), storageId: v.id("_storage"), seconds: v.number() },
  returns: v.null(),
  handler: async (ctx, { roomId, storageId, seconds }) => {
    const me = await requireMember(ctx)
    const mine = await requireVoiceChat(ctx, me, roomId)
    await checkVoice(ctx, storageId, seconds)
    await postMessage(ctx, mine, {
      body: `Voice note, ${formatSeconds(seconds)}`,
      voice: { storageId, seconds },
    })
    return null
  },
})
