import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { FIRST_PAGE, idOf, matched, member, PASSWORD, t, teamMember } from "../tests/app"
import { isExplicit, isSuggestive } from "../lib/chat-rules"
import { highestLevel, LEVELS, nextCard, QUESTIONS, xpOf, type GameCard } from "../lib/game"

type Member = Awaited<ReturnType<typeof member>>

const answerFor = (id: string) =>
  QUESTIONS.find((question) => question.id === id)!.options?.[0] ?? `My answer to ${id}`
const say = (person: Member, roomId: Id<"rooms">, questionId: string, words: string | null = answerFor(questionId)) =>
  person.mutation(api.game.answer, { roomId, questionId, answer: words })
const chat = async (person: Member, roomId: Id<"rooms">) =>
  (await person.query(api.chats.messages, { roomId, paginationOpts: FIRST_PAGE })).page
const cards = async (person: Member, roomId: Id<"rooms">) =>
  (await person.query(api.game.get, { roomId }))!
const idsIn = (level: number) =>
  QUESTIONS.filter((question) => question.level === level).map(({ id }) => id)
async function bothAnswer(one: Member, two: Member, roomId: Id<"rooms">, ids: string[]) {
  for (const id of ids) {
    await say(one, roomId, id)
    await say(two, roomId, id)
  }
}

describe("hidden answers", () => {
  test("show only once both are in", async () => {
    const { ada, ben, roomId } = await matched()
    expect(await say(ada, roomId, "song", "Way Maker")).toEqual({ status: "waiting" })
    // Nothing Ben can load holds her words.
    const seen = JSON.stringify([
      await chat(ben, roomId),
      await cards(ben, roomId),
      await ben.query(api.chats.list),
      await ben.query(api.chats.get, { id: roomId }),
      await say(ben, roomId, "song", null),
      await chat(ben, roomId),
    ])
    expect(seen).not.toContain("Way Maker")
    expect((await cards(ada, roomId)).find(({ id }) => id === "song")).toMatchObject({
      mine: "answered",
      theirs: "notReady",
    })

    expect(await say(ben, roomId, "song", "Imela")).toEqual({ status: "revealed", theirs: "Way Maker" })
    expect((await chat(ada, roomId))[0].card).toMatchObject({ myAnswer: "Way Maker", theirAnswer: "Imela" })
    expect((await chat(ben, roomId))[0].card).toMatchObject({ myAnswer: "Imela", theirAnswer: "Way Maker" })
  })

  test("can't be changed after seeing the other one", async () => {
    const { ada, ben, roomId } = await matched()
    await say(ada, roomId, "song", "First")
    expect(await say(ada, roomId, "song", "Second")).toEqual({ status: "waiting" })
    expect(await say(ben, roomId, "song", "Mine")).toEqual({ status: "revealed", theirs: "First" })
    expect(await say(ada, roomId, "song", "Third")).toEqual({ status: "revealed", theirs: "Mine" })
    expect(await say(ada, roomId, "song", null)).toEqual({ status: "revealed", theirs: "Mine" })
    expect((await chat(ben, roomId))[0].card!.theirAnswer).toBe("First")
  })

  test("take one place in the chat, and count as something new", async () => {
    const { ada, ben, roomId } = await matched()
    await say(ada, roomId, "food")
    expect(await ben.query(api.chats.list)).toMatchObject([{ unread: 1, preview: "Answered a question" }])
    await ben.mutation(api.chats.send, { roomId, body: "Good one" })
    await say(ben, roomId, "food")
    expect((await chat(ada, roomId)).map(({ body }) => body)).toEqual([
      "Answered too. See both answers",
      "Good one",
    ])
    expect(await ada.query(api.chats.list)).toMatchObject([{ unread: 2 }])
  })
})

describe("levels and XP", () => {
  test("open as the pair earns XP together", async () => {
    const { ada, ben, roomId } = await matched()
    const [light, real, deep] = [0, 1, 2].map(idsIn)
    await expect(say(ada, roomId, "faith")).rejects.toThrow("Answer a few more together")
    await expect(say(ada, roomId, "faith", null)).rejects.toThrow("Answer a few more together")
    await bothAnswer(ada, ben, roomId, light.slice(0, 5))
    expect(xpOf(await cards(ben, roomId))).toBe(50)
    await bothAnswer(ada, ben, roomId, real.slice(0, 4))
    await expect(say(ada, roomId, "money")).rejects.toThrow("Answer a few more together")
    await bothAnswer(ada, ben, roomId, real.slice(4, 5))
    await bothAnswer(ada, ben, roomId, [...deep, ...light, ...real])
    const all = await cards(ada, roomId)
    expect(xpOf(all)).toBe(600)
    expect(nextCard(all, [])).toBeUndefined()
  })

  test("nobody earns XP alone, or runs too far ahead", async () => {
    const { ada, ben, roomId } = await matched()
    for (const id of ["food", "trip", "talk"]) await say(ada, roomId, id)
    expect(xpOf(await cards(ada, roomId))).toBe(0)
    await expect(say(ada, roomId, "song")).rejects.toThrow("Give Ben a chance to catch up first")
    // "Not ready yet" is a reply too, so it never holds the other person up.
    await say(ben, roomId, "food", null)
    expect(await say(ada, roomId, "song")).toEqual({ status: "waiting" })
  })

  test("the next card puts the other person's wait first, then the deepest level", () => {
    const start: GameCard[] = QUESTIONS.map(({ id }) => ({ id, mine: "none", theirs: "none" }))
    const change = (ids: string[], to: Partial<GameCard>, from = start) =>
      from.map((card) => (ids.includes(card.id) ? { ...card, ...to } : card))
    expect(nextCard(start, [])?.id).toBe("saturday")
    expect(nextCard(start, [], 1)).toBeUndefined()
    expect(nextCard(change(["laugh"], { theirs: "answered" }), [])?.id).toBe("laugh")
    expect(nextCard(change(["saturday"], { mine: "notReady" }), [])?.id).toBe("morning")
    expect(nextCard(start, idsIn(0))).toBeUndefined()
    const light = change(idsIn(0).slice(0, 5), { mine: "answered", theirs: "answered" })
    expect(nextCard(light, [])?.id).toBe("faith")
    expect(nextCard(light, [], 0)?.id).toBe("plans")
    const ahead = change(["faith", "anger", "sorry"], { mine: "answered" }, light)
    expect(nextCard(ahead, [])).toBeUndefined()
    expect(nextCard(change(["loved"], { theirs: "notReady" }, ahead), [])?.id).toBe("loved")
  })
})

describe("who can play", () => {
  test("only the two people, while they like each other", async () => {
    const { ada, ben, adaId, roomId } = await matched()
    const chi = await member("chi@example.com")
    await say(ada, roomId, "food")
    expect(await chi.query(api.game.get, { roomId })).toBeNull()
    await expect(say(chi, roomId, "food")).rejects.toThrow("when you both like each other")

    await ben.mutation(api.people.choose, { userId: adaId, choice: "none" })
    expect(await ada.query(api.game.get, { roomId })).toBeNull()
    await expect(say(ben, roomId, "food")).rejects.toThrow("when you both like each other")
    await ben.mutation(api.people.choose, { userId: adaId, choice: "like" })
    await ben.mutation(api.safety.block, { userId: adaId })
    expect(await ada.query(api.game.get, { roomId })).toBeNull()
  })

  test("a community has no game", async () => {
    const ada = await member("ada@example.com")
    const roomId = await t.mutation(internal.communities.create, { name: "Picnics", description: "x", topic: "y" })
    await ada.mutation(api.communities.join, { roomId })
    expect(await ada.query(api.game.get, { roomId })).toBeNull()
    await expect(say(ada, roomId, "food")).rejects.toThrow("when you both like each other")
  })
})

describe("what an answer may be", () => {
  test("has to fit the question", async () => {
    const { ada, roomId } = await matched()
    for (const [id, words, message] of [
      ["nope", "x", "isn't available"],
      ["song", "  ", "Write your answer first"],
      ["song", "x".repeat(501), "under 500"],
      ["food", "Pizza", "Choose one of the answers"],
      ["song", "Netflix and chill", "say it another way"],
    ] as const) {
      await expect(say(ada, roomId, id, words)).rejects.toThrow(message)
    }
    expect(await chat(ada, roomId)).toEqual([])
  })

  test("explicit words close the account and reach nobody", async () => {
    const { ada, ben, roomId } = await matched()
    const team = await teamMember()
    expect(await say(ada, roomId, "laugh", "send nudes")).toEqual({ status: "closed" })
    expect(await ben.query(api.chats.list)).toEqual([])
    expect(await team.query(api.team.reports)).toMatchObject([
      { message: { body: "send nudes" }, person: { isClosed: true } },
    ])
  })

  test("honest talk about boundaries and health is fine", () => {
    for (const words of [
      "I'm waiting until marriage to have sex, and I need someone who respects that",
      "No sleeping over, and we don't stay alone late at night",
      "I'm AS, so I would only marry AA",
      "I struggled with porn before and I'm accountable to my pastor",
    ]) {
      expect(isExplicit(words) || isSuggestive(words)).toBe(false)
    }
  })
})

test("either revealed answer can be reported and taken down, a hidden one can't", async () => {
  const { ada, ben, adaId, benId, roomId } = await matched()
  const team = await teamMember()
  const report = async (from: Member, userId: Id<"users">) =>
    from.mutation(api.safety.report, {
      userId,
      messageId: (await chat(from, roomId))[0]._id,
      reason: "harassment",
      details: "",
    })
  await say(ada, roomId, "laugh", "Rude words")
  await expect(report(ben, adaId)).rejects.toThrow("That message isn't available")
  await say(ben, roomId, "laugh", "Kind words")
  await report(ada, benId)
  // The card now belongs to Ben's turn, but Ada's half can be reported as well.
  await report(ben, adaId)
  const reports = await team.query(api.team.reports)
  expect(reports.map(({ message }) => message!.body)).toEqual([
    "What always makes you laugh?\nKind words",
    "What always makes you laugh?\nRude words",
  ])
  await team.mutation(api.team.removeReportedMessage, { reportId: reports[1]._id })
  expect(await chat(ada, roomId)).toEqual([])
  expect(await chat(ben, roomId)).toEqual([])
})

test("deleting an account takes both sides of the game with it", async () => {
  const { ada, ben, roomId } = await matched()
  await bothAnswer(ada, ben, roomId, ["food", "song"])
  await say(ben, roomId, "trip", null)
  expect(await ada.mutation(api.accounts.remove, { confirmation: PASSWORD })).toBe("deleted")
  await t.finishAllScheduledFunctions(vi.runAllTimers)
  expect(await t.run((ctx) => ctx.db.query("gameAnswers").collect())).toEqual([])
  expect(await idOf(ben)).toBeTruthy()
})

test("the questions are sound", () => {
  expect(new Set(QUESTIONS.map(({ id }) => id)).size).toBe(30)
  for (const level of [0, 1, 2]) expect(idsIn(level)).toHaveLength(10)
  // Each level holds enough XP to open the next.
  let earned = 0
  for (const [index, { xp }] of LEVELS.entries()) {
    expect(highestLevel(earned)).toBeGreaterThanOrEqual(index)
    earned += xp * 10
  }
})
