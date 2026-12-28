import { v } from "convex/values"
import type { Id } from "./_generated/dataModel"
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server"
import { fail, requireMember } from "./model/access"
import { answersIn, answerStatus, cardsOf } from "./model/game"
import { limitTo } from "./model/limits"
import { postMessage } from "./model/messages"
import { closeForWords, refusePhoneNumber } from "./model/moderation"
import { likeEachOther } from "./model/people"
import { findMyRoom } from "./model/rooms"
import {
  findQuestion,
  highestLevel,
  isAhead,
  MAX_ANSWER_LENGTH,
  xpOf,
} from "../lib/game"
import { firstName } from "../lib/people"

/** A game belongs to two people who like each other. Null for any other chat. */
async function findGame(ctx: QueryCtx | MutationCtx, viewerId: Id<"users">, roomId: Id<"rooms">) {
  const mine = await findMyRoom(ctx, viewerId, roomId)
  if (mine === null || mine.other === null) return null
  if (!(await likeEachOther(ctx, viewerId, mine.other.userId))) return null
  return { ...mine, other: mine.other, rows: await answersIn(ctx, roomId) }
}

/** Where the two of you are. Says who has answered, never what they wrote. */
export const get = query({
  args: { roomId: v.id("rooms") },
  returns: v.union(
    v.null(),
    v.array(v.object({ id: v.string(), mine: answerStatus, theirs: answerStatus }))
  ),
  handler: async (ctx, { roomId }) => {
    const me = await requireMember(ctx)
    const game = await findGame(ctx, me.userId, roomId)
    return game && cardsOf(game.rows, me.userId)
  },
})

/**
 * Answers a question for good, or with null says "not ready yet", which can still
 * become an answer. The other answer only comes back once yours is in.
 */
export const answer = mutation({
  args: { roomId: v.id("rooms"), questionId: v.string(), answer: v.union(v.string(), v.null()) },
  returns: v.union(
    v.object({ status: v.literal("revealed"), theirs: v.string() }),
    v.object({ status: v.literal("waiting") }),
    v.object({ status: v.literal("notReady") }),
    v.object({ status: v.literal("closed") })
  ),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx)
    const { roomId, questionId } = args
    const game = await findGame(ctx, me.userId, roomId)
    if (game === null) fail("You can play when you both like each other")
    const question = findQuestion(questionId)
    if (question === undefined) fail("That question isn't available")
    const cards = cardsOf(game.rows, me.userId)
    if (question.level > highestLevel(xpOf(cards))) {
      fail("Answer a few more together to open this level")
    }

    const rows = game.rows.filter((row) => row.questionId === questionId)
    const mine = rows.find((row) => row.userId === me.userId)
    const theirs = rows.find((row) => row.userId !== me.userId)
    const outcome =
      theirs?.answer === undefined
        ? ({ status: "waiting" } as const)
        : ({ status: "revealed", theirs: theirs.answer } as const)
    // A second tap, or a second phone. The first answer stands.
    if (mine?.answer !== undefined) return outcome
    await limitTo(ctx, "playGame", me.userId)

    if (args.answer === null) {
      if (mine === undefined) {
        await ctx.db.insert("gameAnswers", { roomId, questionId, userId: me.userId })
      }
      return { status: "notReady" } as const
    }

    const answer = args.answer.trim()
    if (!answer) fail("Write your answer first")
    if (answer.length > MAX_ANSWER_LENGTH) {
      fail(`Keep your answer under ${MAX_ANSWER_LENGTH} characters`)
    }
    if (question.options && !question.options.includes(answer)) fail("Choose one of the answers")
    if (theirs === undefined && isAhead(cards)) {
      fail(`Give ${firstName(game.other.fullName)} a chance to catch up first`)
    }
    if (await closeForWords(ctx, me.userId, roomId, answer)) return { status: "closed" } as const
    await refusePhoneNumber(ctx, me.userId, game.room, answer)

    // One card for each question in the chat: showing both answers moves it to the end.
    if (theirs?.messageId && (await ctx.db.get("messages", theirs.messageId)) !== null) {
      await ctx.db.delete("messages", theirs.messageId)
    }
    const messageId = await postMessage(ctx, game, {
      questionId,
      body: outcome.status === "revealed" ? "Answered too. See both answers" : "Answered a question",
    })
    const given = { roomId, questionId, userId: me.userId, answer, messageId }
    if (mine === undefined) await ctx.db.insert("gameAnswers", given)
    else await ctx.db.replace("gameAnswers", mine._id, given)
    return outcome
  },
})
