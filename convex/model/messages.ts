import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import type { GiftId } from "../../lib/gifts"
import { notify } from "./notify"

const PREVIEW_LENGTH = 120

/** Adds a message to a chat, marks it as read for its author and tells the others. */
export async function postMessage(
  ctx: MutationCtx,
  { room, membership }: { room: Doc<"rooms">; membership: Doc<"roomMembers"> },
  message: {
    body: string
    questionId?: string
    voice?: { storageId: Id<"_storage">; seconds: number }
    gift?: GiftId
  }
) {
  const { userId } = membership
  const messageId = await ctx.db.insert("messages", { roomId: room._id, userId, ...message })
  const messageCount = room.messageCount + 1
  await ctx.db.patch("rooms", room._id, {
    messageCount,
    lastMessage: {
      messageId,
      userId,
      preview: message.body.slice(0, PREVIEW_LENGTH),
      at: Date.now(),
    },
  })
  await ctx.db.patch("roomMembers", membership._id, { readCount: messageCount })
  await notify(ctx, { kind: "message", messageId, number: messageCount })
  return messageId
}
