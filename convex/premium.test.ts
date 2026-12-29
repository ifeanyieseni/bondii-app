import { describe, expect, test, vi } from "vitest"
import { api } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { FIRST_PAGE, idOf, member, signUp, t, teamMember } from "../tests/app"

type Person = Awaited<ReturnType<typeof member>>
type PlanId = "month" | "quarter"

const DAY = 24 * 60 * 60 * 1000
const endOf = async (person: Person) => (await person.query(api.premium.mine)).endsAt
const buy = async (person: Person, plan: PlanId = "month") =>
  person.mutation(api.premium.buy, { plan, card: "works", endsAt: await endOf(person) })
const rows = () => t.run((ctx) => ctx.db.query("premium").collect())
const daysLeft = async (person: Person) => ((await endOf(person))! - Date.now()) / DAY

const plan = {
  category: "Movies",
  title: "Bondii movie night",
  description: "A film, popcorn and time to talk.",
  date: "2027-01-16",
  time: "14:00",
  hours: 3,
  region: "Lagos",
  area: "Yaba",
  meetingPoint: "Cinema entrance",
  groupSize: 3,
  priceNaira: 5000,
}

describe("buying Premium", () => {
  test("lasts as long as was paid for, and then stops by itself", async () => {
    const ada = await member("ada@example.com")
    expect(await endOf(ada)).toBeNull()
    await buy(ada)
    expect(await daysLeft(ada)).toBeCloseTo(30)
    expect(await rows()).toMatchObject([{ plan: "month", amountKobo: 200_000, provider: "test" }])
    const end = (await endOf(ada))!
    vi.setSystemTime(end - 1)
    expect(await endOf(ada)).toBe(end)
    vi.setSystemTime(end)
    expect(await endOf(ada)).toBeNull()
    expect(await rows()).toHaveLength(1) // Nothing renewed
  })

  test("adds to the days that are left, and starts fresh after a gap", async () => {
    const ada = await member("ada@example.com")
    await buy(ada)
    vi.setSystemTime(Date.now() + 10 * DAY)
    await buy(ada, "quarter")
    expect(await daysLeft(ada)).toBeCloseTo(20 + 90)
    vi.setSystemTime(Date.now() + 200 * DAY)
    await buy(ada)
    expect(await daysLeft(ada)).toBeCloseTo(30)
  })

  test("takes the money once when someone taps twice", async () => {
    const ada = await member("ada@example.com")
    const tap = () => ada.mutation(api.premium.buy, { plan: "month", card: "works", endsAt: null })
    await Promise.all([tap(), tap()])
    await tap()
    expect(await rows()).toHaveLength(1)
    const endsAt = await endOf(ada)
    const extend = () => ada.mutation(api.premium.buy, { plan: "month", card: "works", endsAt })
    await extend()
    await extend()
    expect(await rows()).toHaveLength(2)
  })

  test("gives nothing when the bank says no", async () => {
    const ada = await member("ada@example.com")
    const tryCard = () => ada.mutation(api.premium.buy, { plan: "month", card: "declined", endsAt: null })
    for (let i = 0; i < 10; i++) expect(await tryCard()).toBe("declined")
    expect(await endOf(ada)).toBeNull()
    expect(await rows()).toEqual([])
    await expect(tryCard()).rejects.toThrow() // No trying card after card
  })

  test("needs a finished profile that isn't paused", async () => {
    const half = await signUp("half@example.com")
    for (const [person, message] of [[t, "Log in"], [half, "Finish your profile"]] as const) {
      await expect(person.query(api.premium.mine)).rejects.toThrow(message)
      await expect(
        person.mutation(api.premium.buy, { plan: "month", card: "works", endsAt: null })
      ).rejects.toThrow(message)
    }
    const ada = await member("ada@example.com")
    await ada.mutation(api.accounts.setPaused, { isPaused: true })
    await expect(buy(ada)).rejects.toThrow("paused")
    expect(await rows()).toEqual([])
  })
})

describe("with Premium", () => {
  test("the extra filters work, and without it they do nothing", async () => {
    const ada = await member("ada@example.com")
    const chess = await member("chess@example.com", {
      fullName: "Chess Fan", interests: ["Chess"], lookingFor: ["group_hangout", "serious_connection"],
    })
    await member("cook@example.com", { fullName: "Cook Fan", interests: ["Cooking"] })
    const chessId = await idOf(chess)
    await t.run(async (ctx) => {
      const profile = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", chessId)).unique()
      await ctx.db.patch(profile!._id, { availability: ["Saturdays"] })
    })
    const names = async (filter: { lookingFor?: string; interest?: string; free?: string }) =>
      (await ada.query(api.people.list, { paginationOpts: FIRST_PAGE, ...filter })).page
        .map(({ name }) => name)
        .sort()
    const filters = [{ interest: "Chess" }, { lookingFor: "serious_connection" }, { lookingFor: "group_hangout" }, { free: "Saturdays" }]
    for (const filter of filters) expect(await names(filter)).toEqual(["Chess", "Cook"])
    await buy(ada)
    for (const filter of filters) expect(await names(filter)).toEqual(["Chess"])
    expect(await names({ interest: "Chess", lookingFor: "companionship" })).toEqual([])
    expect(await names({})).toEqual(["Chess", "Cook"])
    vi.setSystemTime(Date.now() + 31 * DAY)
    expect(await names({ interest: "Chess" })).toEqual(["Chess", "Cook"])
  })

  test("you see only the people you passed on, and can bring them back", async () => {
    const ada = await member("ada@example.com")
    const ben = await member("ben@example.com", { fullName: "Ben Eze" })
    const chi = await member("chi@example.com", { fullName: "Chi Ade" })
    const dayo = await member("dayo@example.com", { fullName: "Dayo Bello" })
    const benId = await idOf(ben)
    const dayoId = await idOf(dayo)
    await ada.mutation(api.people.choose, { userId: benId, choice: "pass" })
    await ada.mutation(api.people.choose, { userId: dayoId, choice: "pass" })
    await ada.mutation(api.people.choose, { userId: await idOf(chi), choice: "like" })
    await dayo.mutation(api.safety.block, { userId: await idOf(ada) })
    const passed = async (person: Person) =>
      (await person.query(api.people.likes, { direction: "passed", paginationOpts: FIRST_PAGE })).page.map(
        ({ name }) => name
      )
    expect(await passed(ada)).toEqual([])
    await buy(ada)
    expect(await passed(ada)).toEqual(["Ben"]) // Not Dayo, who blocked her
    await buy(ben)
    expect(await passed(ben)).toEqual([]) // Never told who passed on him
    await ada.mutation(api.people.choose, { userId: benId, choice: "none" })
    expect(await passed(ada)).toEqual([])
    const home = await ada.query(api.people.list, { paginationOpts: FIRST_PAGE })
    expect(home.page.map(({ name }) => name)).toEqual(["Ben"])
  })

  test("paid hangouts cost 10% less, and a refund gives back what was paid", async () => {
    const team = await teamMember()
    const id: Id<"outings"> = await team.mutation(api.team.addPaidHangout, plan)
    const ada = await member("ada@example.com")
    const view = async () => (await ada.query(api.outings.get, { id }))!
    const pay = (priceKobo: number) => ada.mutation(api.payments.pay, { id, card: "works", priceKobo })
    expect(await view()).toMatchObject({ priceKobo: 500_000, yourPriceKobo: 500_000 })
    await expect(pay(450_000)).rejects.toThrow("price has changed") // Not without Premium
    await buy(ada)
    expect(await view()).toMatchObject({ priceKobo: 500_000, yourPriceKobo: 450_000 })
    await expect(pay(500_000)).rejects.toThrow("price has changed")
    await pay(450_000)
    expect((await view()).ticket).toMatchObject({ paidKobo: 450_000, refundedAt: null })
    expect(await team.query(api.team.paidHangouts)).toMatchObject([{ paidKobo: 450_000 }])
    await ada.mutation(api.outings.leave, { id })
    expect((await view()).ticket).toMatchObject({ paidKobo: 450_000, refundedAt: expect.any(Number) })
  })
})

test("before deleting an account, you can see what you paid for and lose", async () => {
  const team = await teamMember()
  const soon: Id<"outings"> = await team.mutation(api.team.addPaidHangout, plan)
  const later = await team.mutation(api.team.addPaidHangout, { ...plan, title: "Later one", date: "2027-01-30" })
  const ada = await member("ada@example.com")
  const paidFor = () => ada.query(api.accounts.paidFor)
  expect(await paidFor()).toEqual({ premiumEndsAt: null, tickets: [] })
  for (const id of [soon, later]) await ada.mutation(api.payments.pay, { id, card: "works", priceKobo: 500_000 })
  await buy(ada)
  expect(await paidFor()).toMatchObject({
    premiumEndsAt: await endOf(ada),
    tickets: [{ title: "Later one", paidKobo: 500_000 }, { title: plan.title }],
  })
  await ada.mutation(api.outings.leave, { id: later }) // Refunded
  vi.setSystemTime(new Date("2027-01-15T14:00:00Z"))
  await ada.mutation(api.outings.leave, { id: soon }) // Too late, so the ticket is still theirs
  expect((await paidFor()).tickets).toMatchObject([{ id: soon }])
  await expect(t.query(api.accounts.paidFor)).rejects.toThrow("Log in")
})
