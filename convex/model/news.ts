import type { Infer } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import type { newsKind } from "../schema"
import { findChoice, findOpen } from "./people"
import { findDirectRoom } from "./rooms"

type Kind = Infer<typeof newsKind>

interface NewNews {
  userId: Id<"users">
  kind: Kind
  aboutId?: Id<"users">
  outingId?: Id<"outings">
}

/** These can happen twice to one hangout, and then the latest is what counts. */
const DECISIONS: Kind[] = ["approved", "declined"]

/**
 * Puts something on someone's notifications page. The same thing twice stays one row, so
 * nobody can fill another person's page by liking them, or joining, again and again.
 * Gives the new row, or null when they already had it.
 */
export async function addNews(
  ctx: MutationCtx,
  news: NewNews,
  isAgain = DECISIONS.includes(news.kind)
) {
  const earlier = await ctx.db
    .query("news")
    .withIndex("by_user_and_subject", (q) =>
      q
        .eq("userId", news.userId)
        .eq("kind", news.kind)
        .eq("outingId", news.outingId)
        .eq("aboutId", news.aboutId)
    )
    .unique()
  if (earlier !== null) {
    if (!isAgain) return null
    await ctx.db.delete("news", earlier._id)
  }
  return await ctx.db.insert("news", { ...news, isUnread: true })
}

/**
 * Who likes you, and your chat if you like each other. Null once they took it back, you
 * passed on them, or you can't see each other.
 */
export async function findLike(ctx: QueryCtx, myId: Id<"users">, aboutId: Id<"users">) {
  if ((await findChoice(ctx, aboutId, myId))?.choice !== "like") return null
  const answer = (await findChoice(ctx, myId, aboutId))?.choice
  const profile = answer === "pass" ? null : await findOpen(ctx, myId, aboutId)
  if (profile === null) return null
  const room = answer === "like" ? await findDirectRoom(ctx, myId, aboutId) : null
  return { profile, roomId: room?._id ?? null }
}

/** The same news for everyone going to a hangout, apart from whoever caused it. */
export async function tellGoing(
  ctx: MutationCtx,
  outing: Doc<"outings">,
  kind: "cancelled" | "soon",
  exceptId?: Id<"users">
) {
  const members = await ctx.db
    .query("roomMembers")
    .withIndex("by_room_and_user", (q) => q.eq("roomId", outing.roomId))
    .collect() // At most the size of the hangout
  for (const { userId } of members) {
    if (userId !== exceptId) await addNews(ctx, { userId, kind, outingId: outing._id })
  }
}
