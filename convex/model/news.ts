import type { Infer } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import type { newsKind } from "../schema"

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
 */
export async function addNews(ctx: MutationCtx, news: NewNews) {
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
    if (!DECISIONS.includes(news.kind)) return
    await ctx.db.delete("news", earlier._id)
  }
  await ctx.db.insert("news", { ...news, isUnread: true })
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
