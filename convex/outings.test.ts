import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { FIRST_PAGE, idOf, member, newMember, PASSWORD, signUp, t, teamMember } from "../tests/app"
import { LATE_NOTE, outingRules, START_TIMES, toOutingInput } from "../lib/outing-rules"

type Member = Awaited<ReturnType<typeof member>>

// Tests start at 10 am Lagos time on Sunday 10 January 2027.
const plan = {
  category: "Picnic",
  title: "Picnic in the park",
  description: "Games and small chops. Bring a mat.",
  date: "2027-01-16",
  time: "14:00",
  hours: 3,
  region: "Lagos",
  area: "Yaba",
  meetingPoint: "Secret gate 4",
  groupSize: 3,
}
const listFor = async (person: Member, nearMe?: boolean) =>
  (await person.query(api.outings.list, { paginationOpts: FIRST_PAGE, nearMe })).page
const titles = async (person: Member, nearMe?: boolean) =>
  (await listFor(person, nearMe)).map(({ title }) => title)
const view = (person: Member, id: Id<"outings">) => person.query(api.outings.get, { id })
const chatNames = async (person: Member) =>
  (await person.query(api.chats.list)).map(({ name }) => name)

async function hosted(changes: Partial<typeof plan> = {}) {
  const ada = await member("ada@example.com", { fullName: "Ada Obi" })
  const team = await teamMember()
  const id = await ada.mutation(api.outings.propose, { ...plan, ...changes })
  return { ada, team, id }
}
/** Ada hosts, the team has approved it, and Ben and Chi are members. */
async function approved(changes: Partial<typeof plan> = {}) {
  const { ada, team, id } = await hosted(changes)
  await team.mutation(api.team.approveHangout, { id })
  const ben = await member("ben@example.com", { fullName: "Ben Eze", gender: "male" })
  const chi = await member("chi@example.com", { fullName: "Chi Ade" })
  return { ada, team, ben, chi, id }
}

describe("suggesting a hangout", () => {
  test("only the host and the team know about it until it is approved", async () => {
    const { ada, team, id } = await hosted()
    const ben = await member("ben@example.com")
    expect(await titles(ben)).toEqual([])
    expect(await view(ben, id)).toBeNull()
    expect(await view(team, id)).toBeNull()
    await expect(ben.mutation(api.outings.join, { id })).rejects.toThrow("isn't available")
    expect(await view(ada, id)).toMatchObject({ status: "pending", isHost: true, chatId: null })
    expect(await chatNames(ada)).toEqual([])
    expect(await team.query(api.team.waiting)).toMatchObject({ hangouts: 1 })
    expect(await team.query(api.team.hangouts)).toMatchObject([
      { title: plan.title, meetingPoint: "Secret gate 4", host: { name: "Ada Obi" } },
    ])

    await team.mutation(api.team.approveHangout, { id })
    expect(await titles(ben)).toEqual([plan.title])
    expect(await chatNames(ada)).toEqual([plan.title])
    expect(await team.query(api.team.waiting)).toMatchObject({ hangouts: 0 })
  })

  test("a declined one says why, and can be changed and sent again", async () => {
    const { ada, team, id } = await hosted()
    await expect(ada.mutation(api.outings.propose, { ...plan, id })).rejects.toThrow("can't be changed")
    await team.mutation(api.team.declineHangout, { id, reason: "not_public" })
    const declined = (await view(ada, id))!
    expect(declined).toMatchObject({ status: "declined", note: expect.stringContaining("public place") })
    expect(toOutingInput(declined)).toEqual(plan)

    const ben = await member("ben@example.com")
    await expect(ben.mutation(api.outings.propose, { ...plan, id })).rejects.toThrow("can't be changed")
    await ada.mutation(api.outings.propose, { ...plan, id, area: "Ikeja" })
    expect(await view(ada, id)).toMatchObject({ status: "pending", note: null, area: "Ikeja" })
    await team.mutation(api.team.approveHangout, { id })
    await expect(ada.mutation(api.outings.propose, { ...plan, id })).rejects.toThrow("can't be changed")
    expect(await view(ada, id)).toMatchObject({ spotsLeft: 2 })
  })

  test("the host can take back one nobody has seen", async () => {
    const { ada, id } = await hosted()
    await ada.mutation(api.outings.cancel, { id })
    expect(await view(ada, id)).toBeNull()
    for (const table of ["outings", "rooms", "roomMembers"] as const) {
      expect(await t.run((ctx) => ctx.db.query(table).collect())).toEqual([])
    }
  })

  test("nobody hosts more than 3 at a time", async () => {
    const { ada } = await hosted()
    await ada.mutation(api.outings.propose, plan)
    await ada.mutation(api.outings.propose, plan)
    await expect(ada.mutation(api.outings.propose, plan)).rejects.toThrow("3 hangouts at a time")
  })

  test("needs an approved photo", async () => {
    const newcomer = await newMember("new@example.com")
    await expect(newcomer.mutation(api.outings.propose, plan)).rejects.toThrow("approved photo")
  })

  test.each([
    ["with less than a day's notice", { date: "2027-01-10" }, "24 hours"],
    ["too far ahead", { date: "2027-06-01" }, "3 months"],
    ["on a date that doesn't exist", { date: "2027-02-31" }, "Choose a date"],
    ["ending after 11 pm", { time: "19:00", hours: 6 }, "11 pm"],
    ["in the middle of the night", { time: "02:00" }, "start time"],
    ["at an odd minute", { time: "14:07" }, "start time"],
    ["for two people", { groupSize: 2 }, "how many people"],
    ["for a crowd", { groupSize: 500 }, "how many people"],
    ["outside Nigeria", { region: "Accra" }, "state"],
    ["for something we don't offer", { category: "Nightclub" }, "activity"],
    ["with no name", { title: "  " }, "name"],
    ["with a phone number", { description: "Call 0801 234 5678" }, "phone numbers"],
    ["with a link", { meetingPoint: "https://example.com" }, "links"],
    ["with sexual words", { title: "Netflix and chill" }, "guidelines"],
  ])("is refused %s", async (_case, change, message) => {
    const ada = await member("ada@example.com")
    await expect(ada.mutation(api.outings.propose, { ...plan, ...change })).rejects.toThrow(message)
  })

  test("a missing start time is the only thing the form complains about", () => {
    const checked = outingRules.safeParse({ ...plan, time: "" })
    expect(checked.error?.issues.map(({ message }) => message)).toEqual(["Choose a start time"])
  })

  test("every start time leaves room for at least an hour", () => {
    expect([START_TIMES[0], START_TIMES.at(-1)]).toEqual(["06:00", "22:00"])
    expect(outingRules.safeParse({ ...plan, time: "22:00", hours: 1 }).success).toBe(true)
  })
})

describe("joining", () => {
  test("shows the meeting point, the people and the chat only to those going", async () => {
    const { ada, ben, chi, id } = await approved()
    const before = [await listFor(ben), await view(ben, id)]
    expect(JSON.stringify(before)).not.toContain("Secret gate 4")
    expect(before[1]).toMatchObject({ meetingPoint: null, chatId: null, host: { name: "Ada" } })
    expect(await ben.query(api.outings.people, { id })).toEqual([])

    await ben.mutation(api.outings.join, { id })
    await ben.mutation(api.outings.join, { id }) // A second tap
    const joined = (await view(ben, id))!
    expect(joined).toMatchObject({ meetingPoint: "Secret gate 4", isGoing: true, spotsLeft: 1 })
    const people = await ben.query(api.outings.people, { id })
    expect(people.map(({ name }) => name).sort()).toEqual(["Ada", "Ben"])
    expect(JSON.stringify(people)).not.toContain("Obi")

    const roomId = joined.chatId!
    await ben.mutation(api.chats.send, { roomId, body: "See you there" })
    expect(await ada.query(api.chats.list)).toMatchObject([
      { kind: "hangout", name: plan.title, unread: 1, preview: "Ben: See you there" },
    ])
    expect(await ada.query(api.chats.get, { id: roomId })).toMatchObject({ outingId: id, memberCount: 2, canSend: true })
    await expect(
      chi.query(api.chats.messages, { roomId, paginationOpts: FIRST_PAGE })
    ).rejects.toThrow("isn't available")
    await expect(chi.mutation(api.communities.join, { roomId })).rejects.toThrow("isn't available")
    expect(await chi.query(api.communities.get, { id: roomId })).toBeNull()
  })

  test("stops when it is full, and opens again when someone leaves", async () => {
    const { ada, ben, chi, id } = await approved()
    const dayo = await member("dayo@example.com")
    await ben.mutation(api.outings.join, { id })
    await chi.mutation(api.outings.join, { id })
    await expect(dayo.mutation(api.outings.join, { id })).rejects.toThrow("full")
    await ben.mutation(api.outings.leave, { id })
    await ben.mutation(api.outings.leave, { id })
    expect(await view(ben, id)).toMatchObject({ meetingPoint: null, spotsLeft: 1 })
    expect(await chatNames(ben)).toEqual([])
    await dayo.mutation(api.outings.join, { id })
    await expect(ada.mutation(api.outings.leave, { id })).rejects.toThrow("cancel it instead")
  })

  test("needs an approved photo, and a ticket when it costs money", async () => {
    const { ben, id } = await approved()
    const newcomer = await newMember("new@example.com")
    await expect(newcomer.mutation(api.outings.join, { id })).rejects.toThrow("approved photo")
    await t.run((ctx) => ctx.db.patch("outings", id, { priceKobo: 100 }))
    await expect(ben.mutation(api.outings.join, { id })).rejects.toThrow("need a ticket")
  })

  test("near you means your state", async () => {
    const { ben } = await approved()
    const emeka = await member("emeka@example.com", { region: "Enugu" })
    expect(await titles(ben, true)).toEqual([plan.title])
    expect(await titles(emeka, true)).toEqual([])
    expect(await titles(emeka)).toEqual([plan.title])
  })
})

describe("when it is over or called off", () => {
  test("people going keep it while it runs, and everyone else loses it at the start", async () => {
    const { ben, chi, id } = await approved()
    await ben.mutation(api.outings.join, { id })
    vi.setSystemTime(new Date("2027-01-16T13:30:00Z"))
    await expect(chi.mutation(api.outings.join, { id })).rejects.toThrow("has started")
    await t.mutation(internal.outings.close, { id })
    expect(await titles(chi)).toEqual([])
    expect(await view(chi, id)).toBeNull()
    expect(await view(ben, id)).toMatchObject({ status: "past", meetingPoint: "Secret gate 4", canCancel: false })
    expect(await ben.query(api.outings.mine)).toHaveLength(1)
    vi.setSystemTime(new Date("2027-01-16T16:30:00Z"))
    expect(await ben.query(api.outings.mine)).toEqual([])
    expect(await chatNames(ben)).toEqual([plan.title])
  })

  test("one nobody checked in time goes back to the host", async () => {
    const { ada, team, id } = await hosted()
    vi.setSystemTime(new Date("2027-01-16T13:30:00Z"))
    await expect(team.mutation(api.team.approveHangout, { id })).rejects.toThrow("has passed")
    await t.mutation(internal.outings.close, { id })
    expect(await view(ada, id)).toMatchObject({ status: "declined", note: LATE_NOTE })
  })

  test("only the host or the team can cancel, and people going still see it", async () => {
    const { ada, team, ben, chi, id } = await approved()
    await ben.mutation(api.outings.join, { id })
    await expect(ben.mutation(api.outings.cancel, { id })).rejects.toThrow("Only the host")
    expect(await view(team, id)).toMatchObject({ canCancel: true })
    expect(await view(ben, id)).toMatchObject({ canCancel: false })
    await team.mutation(api.outings.cancel, { id })
    expect(await view(ben, id)).toMatchObject({ status: "cancelled" })
    expect(await view(chi, id)).toBeNull()
    expect(await titles(chi)).toEqual([])
    await expect(ada.mutation(api.outings.cancel, { id })).rejects.toThrow("can't be cancelled")
    const log = await t.run((ctx) => ctx.db.query("teamLog").collect())
    expect(log.at(-1)?.action).toBe(`Cancelled a hangout: ${plan.title}`)
  })
})

describe("staying safe", () => {
  test("a block takes each of them out of the other's hangout", async () => {
    const { ada, ben, chi, id } = await approved()
    await ben.mutation(api.outings.join, { id })
    await chi.mutation(api.outings.join, { id })
    await ada.mutation(api.safety.block, { userId: await idOf(ben) })
    expect(await view(ben, id)).toBeNull()
    expect(await titles(ben)).toEqual([])
    await expect(ben.mutation(api.outings.join, { id })).rejects.toThrow("isn't available")
    await chi.mutation(api.safety.block, { userId: await idOf(ada) })
    expect(await view(chi, id)).toBeNull()
    expect(await view(ada, id)).toMatchObject({ spotsLeft: 2 })
  })

  test("you are told when someone you blocked is going, and they aren't", async () => {
    const { ben, chi, id } = await approved()
    await ben.mutation(api.outings.join, { id })
    await chi.mutation(api.safety.block, { userId: await idOf(ben) })
    expect(await view(chi, id)).toMatchObject({ hasSomeoneYouBlocked: true })
    await chi.mutation(api.outings.join, { id })
    expect(await view(ben, id)).toMatchObject({ hasSomeoneYouBlocked: false })
    expect((await chi.query(api.outings.people, { id })).map(({ name }) => name).sort()).toEqual(["Ada", "Chi"])
  })

  test("a closed account cancels what it hosts and leaves the rest", async () => {
    const { ada, team, ben, chi, id } = await approved()
    const second = await ben.mutation(api.outings.propose, { ...plan, title: "Ben's walk" })
    await team.mutation(api.team.approveHangout, { id: second })
    const waiting = await ben.mutation(api.outings.propose, { ...plan, title: "Waiting" })
    await ben.mutation(api.outings.join, { id })
    await chi.mutation(api.outings.join, { id: second })
    await team.mutation(api.team.closeAccount, { userId: await idOf(ben), reason: "scam" })
    expect(await view(ada, id)).toMatchObject({ spotsLeft: 2 })
    expect(await view(chi, second)).toMatchObject({ status: "cancelled", host: { userId: null } })
    expect(await t.run((ctx) => ctx.db.get("outings", waiting))).toBeNull()
  })

  test("sexual words in its chat close the account and cancel the hangout", async () => {
    const { ada, ben, id } = await approved()
    await ben.mutation(api.outings.join, { id })
    const roomId = (await view(ada, id))!.chatId!
    expect(await ada.mutation(api.chats.send, { roomId, body: "send nudes" })).toBe("closed")
    expect(await view(ben, id)).toMatchObject({ status: "cancelled" })
  })

  test("a deleted account does the same", async () => {
    const { ada, ben, chi, id } = await approved()
    await ben.mutation(api.outings.join, { id })
    await chi.mutation(api.outings.join, { id })
    const chiId = await idOf(chi)
    const adaId = await idOf(ada)
    await chi.mutation(api.accounts.remove, { confirmation: PASSWORD })
    await t.mutation(internal.accounts.eraseRest, { userId: chiId })
    expect(await view(ada, id)).toMatchObject({ spotsLeft: 1 })
    await ada.mutation(api.accounts.remove, { confirmation: PASSWORD })
    await t.mutation(internal.accounts.eraseRest, { userId: adaId })
    expect(await view(ben, id)).toMatchObject({ status: "cancelled", host: { name: "Former member" } })
    expect((await ben.query(api.outings.people, { id })).map(({ name }) => name)).toEqual(["Ben"])
  })

  test("visitors, half-finished accounts and ordinary members are kept out", async () => {
    const { ada, id } = await hosted()
    const half = await signUp("half@example.com")
    for (const [person, message] of [[t, "Log in"], [half, "Finish your profile"]] as const) {
      for (const attempt of [
        () => person.query(api.outings.mine),
        () => person.query(api.outings.people, { id }),
        () => person.mutation(api.outings.propose, plan),
        () => person.mutation(api.outings.join, { id }),
        () => person.mutation(api.outings.leave, { id }),
        () => person.mutation(api.outings.cancel, { id }),
      ]) {
        await expect(attempt()).rejects.toThrow(message)
      }
    }
    for (const attempt of [
      () => ada.query(api.team.hangouts),
      () => ada.mutation(api.team.approveHangout, { id }),
      () => ada.mutation(api.team.declineHangout, { id, reason: "unclear" }),
    ]) {
      await expect(attempt()).rejects.toThrow("Only the Bondii team")
    }
  })
})

describe("notifications", () => {
  const bodyOf = async (about: Parameters<typeof tell>[0]) => (await tell(about))?.notice.body ?? null
  const tell = (about: (typeof internal.notifications.batch)["_args"]["about"]) =>
    t.query(internal.notifications.batch, { about, cursor: null })

  test("say what happened, and stay quiet when it is out of date", async () => {
    const { ada, team, id } = await hosted()
    const news = (kind: "approved" | "declined" | "cancelled" | "soon") =>
      bodyOf({ kind: "outingNews", outingId: id, news: kind })
    expect(await bodyOf({ kind: "outing" })).toContain("hangout is waiting")
    expect(await news("approved")).toBeNull()
    await team.mutation(api.team.declineHangout, { id, reason: "unclear" })
    expect(await news("declined")).toContain("Say more about the plan")
    await ada.mutation(api.outings.propose, { ...plan, id })
    await team.mutation(api.team.approveHangout, { id })
    expect(await news("approved")).toContain("Approved")
    const ben = await member("ben@example.com", { fullName: "Ben Eze" })
    await ben.mutation(api.outings.join, { id })
    expect(await bodyOf({ kind: "outingJoined", outingId: id, userId: await idOf(ben) })).toBe("Ben is coming")
    expect(await news("soon")).toMatch(/16 Jan 2027, 2:00\sPM to 5:00\sPM/)
    expect(await news("soon")).not.toContain("Secret gate 4") // It can show on a locked phone
    await ada.mutation(api.outings.cancel, { id })
    expect(await news("cancelled")).toContain("Cancelled")
    expect(await news("soon")).toBeNull()
  })
})

