import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { FIRST_PAGE, idOf, matched, member, pair, PASSWORD, signUp, t, teamMember } from "../tests/app"

type Person = Awaited<ReturnType<typeof signUp>>

const DAY = 24 * 60 * 60 * 1000
const send = (person: Person, roomId: Id<"rooms">, body: string) =>
  person.mutation(api.chats.send, { roomId, body })
const wait = (time: number) => vi.setSystemTime(Date.now() + time)
const paginationOpts = FIRST_PAGE
const names = async (person: Person) =>
  (await person.query(api.people.list, { paginationOpts })).page.map(({ name }) => name)

describe("phone numbers", () => {
  test("are stopped for 7 days after a match, and nobody sees them", async () => {
    const { ada, ben, roomId } = await matched()
    for (const body of ["Call me on 0803 123 4567", "zero eight zero three 1234567", "wa.me/2348031234567"]) {
      await expect(send(ada, roomId, body)).rejects.toThrow("from Sun, 17 Jan 2027")
    }
    expect((await ben.query(api.chats.messages, { roomId, paginationOpts })).page).toEqual([])
    expect((await ada.query(api.users.me))?.isClosed).toBe(false)
    const { numbersOpenAt } = (await ada.query(api.chats.get, { id: roomId }))!

    wait(7 * DAY - 60_000)
    await expect(send(ada, roomId, "08031234567")).rejects.toThrow("Not sent")
    wait(61_000)
    expect(Date.now()).toBeGreaterThanOrEqual(numbersOpenAt!)
    expect(await send(ada, roomId, "08031234567")).toBe("sent")
    expect((await ada.query(api.chats.get, { id: roomId }))?.numbersOpenAt).toBeNull()
  })

  test("can't be sent in pieces, or as an answer in the game", async () => {
    const { ada, ben, roomId } = await matched()
    await send(ada, roomId, "0803")
    await send(ada, roomId, "123")
    await expect(send(ada, roomId, "4567")).rejects.toThrow("Not sent")
    await send(ben, roomId, "What is that?") // Someone else spoke, so it is no longer one number
    expect(await send(ada, roomId, "4567")).toBe("sent")
    await expect(
      ada.mutation(api.game.answer, { roomId, questionId: "song", answer: "0803 123 4567" })
    ).rejects.toThrow("Not sent")
  })

  test("never go in a community, and always may in a hangout chat", async () => {
    const ada = await member("ada@example.com")
    const roomId: Id<"rooms"> = await t.mutation(internal.communities.create, {
      name: "Picnics", description: "Days out", topic: "Outings",
    })
    await ada.mutation(api.communities.join, { roomId })
    wait(30 * DAY)
    await expect(send(ada, roomId, "0803 123 4567")).rejects.toThrow("Anyone can join")

    const outing: Id<"outings"> = await t.mutation(internal.outings.create, {
      title: "Beach day", description: "Sun", category: "Beach", area: "Lekki", region: "Lagos",
      meetingPoint: "Gate", startsAt: "2027-03-01T10:00:00+01:00", endsAt: "2027-03-01T12:00:00+01:00",
      priceKobo: 0, spotsTotal: 5,
    })
    await ada.mutation(api.outings.join, { id: outing })
    const { chatId } = (await ada.query(api.outings.get, { id: outing }))!
    expect(await send(ada, chatId!, "I'm at the gate, 0803 123 4567")).toBe("sent")
  })
})

describe("asking for help", () => {
  const question = { topic: "account", body: "  My photo is still waiting  " } as const

  test("goes to the team, and the answer comes back to that person only", async () => {
    const { ada, ben } = await pair()
    const team = await teamMember()
    await ada.mutation(api.help.ask, question)
    expect(await team.query(api.team.waiting)).toMatchObject({ help: 1 })
    const [request] = await team.query(api.team.helpRequests)
    expect(request).toMatchObject({
      topic: "My account or profile", body: "My photo is still waiting", person: { name: "Ada Obi", isClosed: false },
    })

    await expect(team.mutation(api.team.answerHelp, { id: request._id, reply: "  " })).rejects.toThrow("Write a reply")
    await team.mutation(api.team.answerHelp, { id: request._id, reply: "We just approved it" })
    await expect(team.mutation(api.team.answerHelp, { id: request._id, reply: "Again" })).rejects.toThrow("already")
    expect(await team.query(api.team.helpRequests)).toEqual([])

    expect(await ada.query(api.help.unread)).toBe(1)
    expect(await ada.query(api.help.mine)).toMatchObject([{ reply: "We just approved it", isAnswered: true }])
    await ada.mutation(api.help.markRead)
    expect(await ada.query(api.help.unread)).toBe(0)
    expect(await ben.query(api.help.mine)).toEqual([])
    const log = await t.run((ctx) => ctx.db.query("teamLog").order("desc").first())
    expect(log?.action).toBe("Answered a message")
  })

  test("can be closed without an answer", async () => {
    const ada = await member("ada@example.com")
    const team = await teamMember()
    await ada.mutation(api.help.ask, question)
    const [{ _id: id }] = await team.query(api.team.helpRequests)
    await team.mutation(api.team.answerHelp, { id, reply: null })
    expect(await ada.query(api.help.mine)).toMatchObject([{ isAnswered: true, reply: null }])
    expect(await ada.query(api.help.unread)).toBe(0)
  })

  test("needs words, and stops at 3 waiting", async () => {
    const ada = await member("ada@example.com")
    await expect(ada.mutation(api.help.ask, { ...question, body: " " })).rejects.toThrow("Tell us")
    await expect(ada.mutation(api.help.ask, { ...question, body: "x".repeat(1001) })).rejects.toThrow("under 1000")
    for (let count = 0; count < 3; count++) await ada.mutation(api.help.ask, question)
    await expect(ada.mutation(api.help.ask, question)).rejects.toThrow("3 messages waiting")
  })

  test("works for a closed account, but not for strangers", async () => {
    const { ada, roomId } = await matched()
    const team = await teamMember()
    expect(await send(ada, roomId, "send nudes")).toBe("closed")
    await ada.mutation(api.help.ask, { topic: "account", body: "It was a mistake" })
    const [request] = await team.query(api.team.helpRequests)
    expect(request.person.isClosed).toBe(true)
    await team.mutation(api.team.answerHelp, { id: request._id, reply: "We looked at it" })
    expect(await ada.query(api.help.mine)).toMatchObject([{ reply: "We looked at it" }])
    await expect(ada.query(api.chats.list)).rejects.toThrow("account is closed") // Nothing else opens

    for (const [person, message] of [
      [t, "Log in"],
      [await signUp("half@example.com"), "Finish your profile"],
    ] as const) {
      for (const attempt of [
        () => person.query(api.help.mine),
        () => person.query(api.help.unread),
        () => person.mutation(api.help.markRead),
        () => person.mutation(api.help.ask, question),
      ]) {
        await expect(attempt()).rejects.toThrow(message)
      }
    }
  })
})

describe("pausing", () => {
  const pause = (person: Person, isPaused = true) => person.mutation(api.accounts.setPaused, { isPaused })

  test("hides someone from new people, and coming back undoes it", async () => {
    const { ada, ben, adaId, benId } = await pair()
    const roomId: Id<"rooms"> = await t.mutation(internal.communities.create, {
      name: "Picnics", description: "Days out", topic: "Outings",
    })
    for (const person of [ada, ben]) await person.mutation(api.communities.join, { roomId })
    await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
    const seen = async () => ({
      list: await names(ben),
      profile: (await ben.query(api.people.get, { id: adaId }))?.name ?? null,
      likes: (await ben.query(api.people.likes, { direction: "received", paginationOpts })).page.length,
      members: (await ben.query(api.communities.members, { roomId, paginationOpts })).page.length,
    })
    expect(await seen()).toEqual({ list: ["Ada"], profile: "Ada", likes: 1, members: 2 })

    await pause(ada)
    await pause(ada) // A second tap changes nothing
    expect(await seen()).toEqual({ list: [], profile: null, likes: 0, members: 1 })
    await expect(ben.mutation(api.people.choose, { userId: adaId, choice: "like" })).rejects.toThrow("isn't available")
    expect((await ada.query(api.profiles.mine)).isPaused).toBe(true)
    expect((await ada.query(api.people.get, { id: adaId }))?.isMe).toBe(true)

    await pause(ada, false)
    expect(await seen()).toEqual({ list: ["Ada"], profile: "Ada", likes: 1, members: 2 })
  })

  test("keeps the chats someone has, and says they are on a break", async () => {
    const { ada, ben, adaId, roomId } = await matched()
    expect((await ben.query(api.chats.get, { id: roomId }))?.isPaused).toBe(false)
    await pause(ada)
    expect(await ben.query(api.chats.get, { id: roomId })).toMatchObject({ name: "Ada", isPaused: true, canSend: true })
    expect((await ada.query(api.chats.get, { id: roomId }))?.isPaused).toBe(false) // Ben isn't
    expect(await ben.query(api.people.get, { id: adaId })).toMatchObject({ name: "Ada" })
    expect(await send(ben, roomId, "Rest well")).toBe("sent")
    expect(await send(ada, roomId, "Thank you")).toBe("sent")
  })

  test("stops new likes and hangouts, and waits for one they host", async () => {
    const { ada, ben, benId } = await pair()
    const plan = {
      category: "Picnic", title: "Picnic at Ikoyi", description: "Bring a mat and something to share",
      date: "2027-01-16", time: "15:00", hours: 2, region: "Lagos", area: "Ikoyi",
      meetingPoint: "Front gate", groupSize: 5,
    }
    const id = await ada.mutation(api.outings.propose, plan)
    await expect(pause(ada)).rejects.toThrow("You're hosting Picnic at Ikoyi")
    await ada.mutation(api.outings.cancel, { id })
    await pause(ada)
    await expect(ada.mutation(api.people.choose, { userId: benId, choice: "like" })).rejects.toThrow("paused")
    await expect(ada.mutation(api.outings.propose, plan)).rejects.toThrow("paused")

    const bens = await ben.mutation(api.outings.propose, plan)
    await (await teamMember()).mutation(api.team.approveHangout, { id: bens })
    await expect(ada.mutation(api.outings.join, { id: bens })).rejects.toThrow("paused")
  })
})

test("deleting an account takes its help messages too", async () => {
  const ada = await member("ada@example.com")
  await ada.mutation(api.help.ask, { topic: "other", body: "Hello" })
  const userId = await idOf(ada)
  await ada.mutation(api.accounts.remove, { confirmation: PASSWORD })
  await t.finishAllScheduledFunctions(vi.runAllTimers)
  const left = await t.run((ctx) =>
    ctx.db.query("helpRequests").withIndex("by_user", (q) => q.eq("userId", userId)).collect()
  )
  expect(left).toEqual([])
})
