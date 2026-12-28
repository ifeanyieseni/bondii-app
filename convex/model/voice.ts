import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { getVoiceError } from "../../lib/voice-rules"
import { fail } from "./access"
import { findPhoto } from "./photos"

/** Refuses anything that isn't a fresh recording, such as a file from another message. */
export async function checkVoice(ctx: QueryCtx, storageId: Id<"_storage">, seconds: number) {
  const file = await ctx.db.system.get("_storage", storageId)
  const used = await ctx.db
    .query("messages")
    .withIndex("by_voice", (q) => q.eq("voice.storageId", storageId))
    .first()
  if (file === null || used !== null || (await findPhoto(ctx, storageId)) !== null) {
    fail("That recording can't be used. Try again")
  }
  const problem = getVoiceError({ type: file.contentType ?? "", size: file.size, seconds })
  if (problem) fail(problem)
}

/** Deletes a recording for good, unless the team still has to listen to it for a report. */
async function dropVoice(ctx: MutationCtx, storageId: Id<"_storage">) {
  const report = await ctx.db
    .query("reports")
    .withIndex("by_voice_and_status", (q) =>
      q.eq("message.voice.storageId", storageId).eq("status", "open")
    )
    .first()
  if (report !== null || (await ctx.db.system.get("_storage", storageId)) === null) return
  await ctx.storage.delete(storageId)
}

/** Deletes a message together with its recording. */
export async function eraseMessage(ctx: MutationCtx, message: Doc<"messages">) {
  await ctx.db.delete("messages", message._id)
  if (message.voice) await dropVoice(ctx, message.voice.storageId)
}

/** Once a report is done, its recording goes too if the message itself is no longer in a chat. */
export async function releaseVoice(ctx: MutationCtx, { message }: Doc<"reports">) {
  if (!message?.voice) return
  const sent = message.messageId ? await ctx.db.get("messages", message.messageId) : null
  if (sent === null || sent.removed) await dropVoice(ctx, message.voice.storageId)
}
