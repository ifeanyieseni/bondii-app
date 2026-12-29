import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import { FIRST_PAGE, idOf, member, pair, PASSWORD, signUp, t, teamMember } from "../tests/app"

type Person = Awaited<ReturnType<typeof member>>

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
const newsOf = async (person: Person) =>
  (await person.query(api.news.list, { paginationOpts: FIRST_PAGE })).page
/** Such as "like Ada" or "joined Ben", latest first. */
const linesOf = async (person: Person) =>
  (await newsOf(person)).map(({ kind, person }) => (person ? `${kind} ${person.name}` : kind))
const unread = (person: Person) => person.query(api.news.unread)
const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers)

async function hosted() {
  const ada = await member("ada@example.com", { fullName: "Ada Obi" })
  const team = await teamMember()
  const id = await ada.mutation(api.outings.propose, plan)
  return { ada, team, id }
}
/** Ada hosts, and Ben and Chi are going. */
async function going() {
  const { ada, team, id } = await hosted()
  await team.mutation(api.team.approveHangout, { id })
  const ben = await member("ben@example.com", { fullName: "Ben Eze", gender: "male" })
  const chi = await member("chi@example.com", { fullName: "Chi Ade" })
  await ben.mutation(api.outings.join, { id })
  await chi.mutation(api.outings.join, { id })
  return { ada, team, ben, chi, id }
}

test("only a member reads it, and only their own", async () => {
  const half = await signUp("half@example.com")
  for (const [person, message] of [[t, "Log in"], [half, "Finish your profile"]] as const) {
    await expect(person.query(api.news.list, { paginationOpts: FIRST_PAGE })).rejects.toThrow(message)
    await expect(person.query(api.news.unread)).rejects.toThrow(message)
    await expect(person.mutation(api.news.markRead)).rejects.toThrow(message)
  }
  const { ada, ben, benId } = await pair()
  const chi = await member("chi@example.com")
  await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
  expect(await linesOf(ben)).toEqual(["like Ada"])
  expect(await linesOf(chi)).toEqual([])
  await chi.mutation(api.news.markRead)
  expect(await unread(ben)).toBe(1)
})

describe("likes", () => {
  test("turn into a match for both, once each", async () => {
    const { ada, ben, adaId, benId } = await pair()
    await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
    expect(await newsOf(ben)).toMatchObject([{ kind: "like", roomId: null, isUnread: true }])
    expect(await newsOf(ada)).toEqual([])
    const roomId = await ben.mutation(api.people.choose, { userId: adaId, choice: "like" })
    expect(roomId).not.toBeNull()
    expect(await newsOf(ada)).toMatchObject([{ person: { name: "Ben" }, roomId }])
    expect(await newsOf(ben)).toMatchObject([{ person: { name: "Ada" }, roomId }])
  })

  test("can't be used to fill someone's page", async () => {
    const { ada, ben, benId } = await pair()
    for (const choice of ["like", "like", "none", "like", "pass", "like"] as const) {
      await ada.mutation(api.people.choose, { userId: benId, choice })
    }
    expect(await linesOf(ben)).toEqual(["like Ada"])
    await ben.mutation(api.news.markRead)
    await ada.mutation(api.people.choose, { userId: benId, choice: "none" })
    await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
    expect(await unread(ben)).toBe(0)
  })

  test("disappear when they are taken back, answered with a pass, or blocked", async () => {
    const { ada, ben, adaId, benId } = await pair()
    const like = () => ada.mutation(api.people.choose, { userId: benId, choice: "like" })
    await like()
    await ada.mutation(api.people.choose, { userId: benId, choice: "none" })
    expect([await linesOf(ben), await unread(ben)]).toEqual([[], 0]) // Nor that there was one
    await like()
    await ben.mutation(api.people.choose, { userId: adaId, choice: "pass" })
    expect([await linesOf(ben), await unread(ben)]).toEqual([[], 0])
    await ben.mutation(api.people.choose, { userId: adaId, choice: "none" })
    expect(await linesOf(ben)).toEqual(["like Ada"])
    await ada.mutation(api.accounts.setPaused, { isPaused: true })
    expect(await linesOf(ben)).toEqual([])
    await ada.mutation(api.accounts.setPaused, { isPaused: false })
    await ada.mutation(api.safety.block, { userId: benId })
    expect([await linesOf(ben), await unread(ben)]).toEqual([[], 0])
  })

  test("a pass is never told", async () => {
    const { ada, ben, benId } = await pair()
    await ada.mutation(api.people.choose, { userId: benId, choice: "pass" })
    expect(await t.run((ctx) => ctx.db.query("news").collect())).toEqual([])
    expect(await linesOf(ben)).toEqual([])
  })
})

describe("hangouts", () => {
  test("the host hears the team's answer every time, and only the latest shows", async () => {
    const { ada, team, id } = await hosted()
    await team.mutation(api.team.declineHangout, { id, reason: "unclear" })
    expect(await newsOf(ada)).toMatchObject([
      { kind: "declined", outing: { title: plan.title, note: expect.stringContaining("the plan") } },
    ])
    await ada.mutation(api.news.markRead)
    await ada.mutation(api.outings.propose, { ...plan, id })
    expect(await linesOf(ada)).toEqual([])
    await team.mutation(api.team.declineHangout, { id, reason: "unclear" })
    expect([await linesOf(ada), await unread(ada)]).toEqual([["declined"], 1])
    await ada.mutation(api.outings.propose, { ...plan, id })
    await team.mutation(api.team.approveHangout, { id })
    expect(await linesOf(ada)).toEqual(["approved"])
  })

  test("the host hears who joined, for as long as they are going", async () => {
    const { ada, ben, chi, id } = await going()
    expect(await linesOf(ada)).toEqual(["joined Chi", "joined Ben", "approved"])
    expect(await linesOf(ben)).toEqual([])
    await chi.mutation(api.outings.leave, { id })
    expect(await linesOf(ada)).toEqual(["joined Ben", "approved"])
    await ada.mutation(api.safety.block, { userId: await idOf(ben) })
    expect(await linesOf(ada)).toEqual(["approved"])
  })

  test("a cancelled one is told to everyone going, apart from whoever cancelled", async () => {
    const { ada, ben, chi, team, id } = await going()
    await chi.mutation(api.outings.leave, { id })
    await team.mutation(api.outings.cancel, { id })
    expect(await linesOf(ben)).toEqual(["cancelled"])
    expect(await linesOf(chi)).toEqual([])
    expect((await linesOf(ada))[0]).toBe("cancelled")
    expect(await linesOf(team)).toEqual([])
    expect(JSON.stringify(await newsOf(ben))).not.toContain(plan.meetingPoint)
  })

  test("a reminder comes 3 hours before, and never for a cancelled one", async () => {
    const { ben, chi, id } = await going()
    await chi.mutation(api.outings.leave, { id })
    vi.setSystemTime(new Date("2027-01-16T09:59:00Z"))
    expect(await linesOf(ben)).toEqual([])
    await t.mutation(internal.news.remind, { id })
    await t.mutation(internal.news.remind, { id })
    expect(await linesOf(ben)).toEqual(["soon"])
    expect(await linesOf(chi)).toEqual([])
  })

  test("the reminder is set when the team approves", async () => {
    const { ada, ben } = await going()
    await settle() // Runs the reminder, and then the start
    expect(await linesOf(ben)).toEqual(["soon"])
    expect((await linesOf(ada))[0]).toBe("soon")
  })

  test("a cancelled one sends no reminder", async () => {
    const { ada, ben, id } = await going()
    await ada.mutation(api.outings.cancel, { id })
    await settle()
    expect(await linesOf(ben)).toEqual(["cancelled"])
    expect(await linesOf(ada)).not.toContain("soon")
  })

  test("a paid one says the money comes back", async () => {
    const team = await teamMember()
    const id = await team.mutation(api.team.addPaidHangout, { ...plan, priceNaira: 5000 })
    const ada = await member("ada@example.com")
    await ada.mutation(api.payments.pay, { id, card: "works", priceKobo: 500_000 })
    await team.mutation(api.outings.cancel, { id })
    expect(await newsOf(ada)).toMatchObject([{ kind: "cancelled", outing: { isPaid: true } }])
  })
})

test("reading clears the count but keeps the list", async () => {
  const { ada, ben } = await going()
  expect(await unread(ada)).toBe(3)
  await ada.mutation(api.news.markRead)
  expect(await unread(ada)).toBe(0)
  expect((await newsOf(ada)).map(({ isUnread }) => isUnread)).toEqual([false, false, false])
  await ben.mutation(api.people.choose, { userId: await idOf(ada), choice: "like" })
  expect(await unread(ada)).toBe(1)
})

test("a deleted account leaves nothing behind on anyone's page", async () => {
  const { ada, ben, adaId, benId } = await pair()
  await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
  await ben.mutation(api.people.choose, { userId: adaId, choice: "like" })
  expect(await ada.mutation(api.accounts.remove, { confirmation: PASSWORD })).toBe("deleted")
  expect(await linesOf(ben)).toEqual([])
  await settle()
  expect(await t.run((ctx) => ctx.db.query("news").collect())).toEqual([])
})
