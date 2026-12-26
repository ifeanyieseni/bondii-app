import { v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { findQuestion, QUESTIONS, type AnswerStatus, type GameCard } from "../../lib/game"

type Ctx = QueryCtx | MutationCtx
type Answer = Doc<"gameAnswers">

export const answerStatus = v.union(v.literal("answered"), v.literal("notReady"), v.literal("none"))

/** Every answer in a chat: at most one for each person and question. */
export const answersIn = (ctx: Ctx, roomId: Id<"rooms">) =>
  ctx.db
    .query("gameAnswers")
    .withIndex("by_room_and_question", (q) => q.eq("roomId", roomId))
    .take(QUESTIONS.length * 2)

const statusOf = (row: Answer | undefined): AnswerStatus =>
  row === undefined ? "none" : row.answer === undefined ? "notReady" : "answered"

/** Where the pair stands on every question, seen by one of them. Never what anyone wrote. */
export const cardsOf = (rows: Answer[], viewerId: Id<"users">): GameCard[] =>
  QUESTIONS.map(({ id }) => {
    const both = rows.filter((row) => row.questionId === id)
    return {
      id,
      mine: statusOf(both.find((row) => row.userId === viewerId)),
      theirs: statusOf(both.find((row) => row.userId !== viewerId)),
    }
  })

export const chatCard = v.object({
  questionId: v.string(),
  mine: answerStatus,
  theirs: answerStatus,
  myAnswer: v.union(v.string(), v.null()),
  theirAnswer: v.union(v.string(), v.null()), // Null until both have answered
})

const answersTo = (ctx: Ctx, roomId: Id<"rooms">, questionId: string) =>
  ctx.db
    .query("gameAnswers")
    .withIndex("by_room_and_question", (q) => q.eq("roomId", roomId).eq("questionId", questionId))
    .take(2)

/** A question as it shows in the chat. The other answer stays here until you have given yours. */
export async function chatCardFor(ctx: Ctx, message: Doc<"messages">, viewerId: Id<"users">) {
  if (message.questionId === undefined) return null
  const rows = await answersTo(ctx, message.roomId, message.questionId)
  const mine = rows.find((row) => row.userId === viewerId)
  const theirs = rows.find((row) => row.userId !== viewerId)
  return {
    questionId: message.questionId,
    mine: statusOf(mine),
    theirs: statusOf(theirs),
    myAnswer: mine?.answer ?? null,
    theirAnswer: mine?.answer === undefined ? null : (theirs?.answer ?? null),
  }
}

/** What this person said in a message, or null when it holds nothing of theirs to see. */
export async function wordsIn(ctx: Ctx, message: Doc<"messages">, userId: Id<"users">) {
  if (message.questionId === undefined) return message.userId === userId ? message.body : null
  const rows = await answersTo(ctx, message.roomId, message.questionId)
  const answered = rows.filter((row) => row.answer !== undefined)
  const theirs = answered.find((row) => row.userId === userId)
  if (answered.length < 2 || theirs === undefined) return null
  return `${findQuestion(message.questionId)?.text}\n${theirs.answer}`
}
