import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { FIRST_PAGE, idOf, member, newMember, PASSWORD, signUp, t, teamMember } from "../tests/app"

type Person = Awaited<ReturnType<typeof signUp>>

// Tests start at 10 am Lagos time on Sunday 10 January 2027.
const freePlan = {
  category: "Movies",
  title: "Bondii movie night",
  description: "A film, popcorn and time to talk.",
  date: "2027-01-16",
  time: "14:00",
  hours: 3,
  region: "Lagos",
  area: "Yaba",
  meetingPoint: "Secret door 2",
  groupSize: 3,
}
const plan = { ...freePlan, priceNaira: 5000 }
const DAY_BEFORE = new Date("2027-01-15T13:00:00Z") // Exactly 24 hours before it starts
const WEEK_AFTER = new Date("2027-01-23T16:00:00Z") // A week after it ends
const view = (person: Person, id: Id<"outings">) => person.query(api.outings.get, { id })
const buy = (person: Person, id: Id<"outings">) => person.mutation(api.payments.pay, { id, card: "works", priceKobo: 500_000 })
const payments = () => t.run((ctx) => ctx.db.query("payments").collect())

async function onSale(changes: Partial<typeof plan> = {}) {
  const team = await teamMember()
  const id = await team.mutation(api.team.addPaidHangout, { ...plan, ...changes })
  const ben = await member("ben@example.com", { fullName: "Ben Eze", gender: "male" })
  const chi = await member("chi@example.com", { fullName: "Chi Ade" })
  return { team, ben, chi, id }
}

describe("paying for a hangout", () => {
  test("gives you a place, a ticket and the meeting point, and takes the price once", async () => {
    const { ben, id } = await onSale()
    expect(await view(ben, id)).toMatchObject({
      priceKobo: 500_000, ticket: null, meetingPoint: null, spotsLeft: 3, host: { name: "Bondii team" },
    })
    await Promise.all([buy(ben, id), buy(ben, id)])
    await buy(ben, id)
    expect(await view(ben, id)).toMatchObject({
      isGoing: true,
      meetingPoint: "Secret door 2",
      spotsLeft: 2,
      ticket: { code: expect.stringMatching(/^[A-Z2-9]{6}$/), paidKobo: 500_000, refundedAt: null },
    })
    expect(await payments()).toMatchObject([{ amountKobo: 500_000, provider: "test" }])
  })

  test("a card the bank turns down changes nothing", async () => {
    const { ben, id } = await onSale()
    const tryCard = () => ben.mutation(api.payments.pay, { id, card: "declined", priceKobo: 500_000 })
    expect(await tryCard()).toBe("declined")
    expect(await view(ben, id)).toMatchObject({ isGoing: false, ticket: null, spotsLeft: 3 })
    expect(await payments()).toEqual([])
    for (let i = 1; i < 10; i++) await tryCard()
    await expect(tryCard()).rejects.toThrow("tried to pay a lot") // No trying card after card
  })

  test("nobody gets in without paying, and a free one takes no money", async () => {
    const { ben, id } = await onSale()
    await expect(ben.mutation(api.outings.join, { id })).rejects.toThrow("need a ticket")
    const free = await ben.mutation(api.outings.propose, freePlan)
    const team = await teamMember("second@example.com")
    await team.mutation(api.team.approveHangout, { id: free })
    const dayo = await member("dayo@example.com")
    await expect(buy(dayo, free)).rejects.toThrow("free")
    expect(await payments()).toEqual([])
  })

  test("nobody pays when they can't come", async () => {
    const { team, ben, chi, id } = await onSale()
    const newcomer = await newMember("new@example.com")
    await expect(buy(newcomer, id)).rejects.toThrow("approved photo")
    await chi.mutation(api.accounts.setPaused, { isPaused: true })
    await expect(buy(chi, id)).rejects.toThrow("paused")
    await chi.mutation(api.accounts.setPaused, { isPaused: false })
    const dayo = await member("dayo@example.com")
    for (const person of [team, ben, chi]) await buy(person, id)
    await expect(buy(dayo, id)).rejects.toThrow("full")
    await ben.mutation(api.outings.leave, { id })
    vi.setSystemTime(new Date("2027-01-16T13:30:00Z"))
    await expect(buy(dayo, id)).rejects.toThrow("has started")
    expect(await payments()).toHaveLength(3)
  })
})

describe("getting your money back", () => {
  test("comes with leaving more than 24 hours before, and you can buy again", async () => {
    const { ben, id } = await onSale()
    await buy(ben, id)
    vi.setSystemTime(DAY_BEFORE.getTime() - 1)
    await ben.mutation(api.outings.leave, { id })
    await ben.mutation(api.outings.leave, { id })
    expect(await view(ben, id)).toMatchObject({
      isGoing: false, spotsLeft: 3, ticket: { refundedAt: DAY_BEFORE.getTime() - 1 },
    })
    await buy(ben, id)
    expect((await payments()).map(({ refundedAt }) => refundedAt !== undefined)).toEqual([true, false])
    expect(await view(ben, id)).toMatchObject({ isGoing: true, ticket: { refundedAt: null } })
  })

  test("doesn't come later than that, but the ticket still works", async () => {
    const { ben, id } = await onSale()
    await buy(ben, id)
    vi.setSystemTime(DAY_BEFORE)
    await ben.mutation(api.outings.leave, { id })
    expect(await view(ben, id)).toMatchObject({ isGoing: false, spotsLeft: 3, ticket: { refundedAt: null } })
    await ben.mutation(api.payments.pay, { id, card: "declined", priceKobo: 500_000 }) // Nothing is charged, so no card matters
    expect(await view(ben, id)).toMatchObject({ isGoing: true })
    expect(await payments()).toHaveLength(1)
  })

  test("is never promised to someone and then not given", async () => {
    const { ben, chi, id } = await onSale()
    const pay = (person: Person, withRefund: boolean) =>
      person.mutation(api.payments.pay, { id, card: "works", priceKobo: 500_000, withRefund })
    vi.setSystemTime(DAY_BEFORE.getTime() - 1)
    expect(await pay(ben, true)).toBe("paid")
    vi.setSystemTime(DAY_BEFORE)
    expect(await ben.mutation(api.outings.leave, { id, withRefund: true })).toBe("refunds_ended")
    expect(await view(ben, id)).toMatchObject({ isGoing: true, ticket: { refundedAt: null } })
    expect(await ben.mutation(api.outings.leave, { id, withRefund: false })).toBe("left")
    expect(await view(ben, id)).toMatchObject({ isGoing: false, ticket: { refundedAt: null } })
    expect(await pay(chi, true)).toBe("refunds_ended")
    expect(await payments()).toHaveLength(1)
    expect(await pay(chi, false)).toBe("paid")
  })

  test("comes to everyone when we cancel, however late, even to those who left", async () => {
    const { team, ben, chi, id } = await onSale()
    await buy(ben, id)
    await buy(chi, id)
    vi.setSystemTime(DAY_BEFORE)
    await chi.mutation(api.outings.leave, { id })
    await expect(ben.mutation(api.outings.cancel, { id })).rejects.toThrow("Only the host")
    await team.mutation(api.outings.cancel, { id })
    expect((await payments()).map(({ refundedAt }) => refundedAt)).toEqual([
      DAY_BEFORE.getTime(), DAY_BEFORE.getTime(),
    ])
    expect(await view(ben, id)).toMatchObject({ status: "cancelled", ticket: { refundedAt: DAY_BEFORE.getTime() } })
    await expect(buy(chi, id)).rejects.toThrow("isn't available")
    const about = { kind: "outingNews" as const, outingId: id, news: "cancelled" as const }
    const news = await t.query(internal.notifications.batch, { about, cursor: null })
    expect(news?.notice.body).toContain("Your payment is refunded")
  })

  test("is told to people who had left, once, and they can open the page", async () => {
    vi.stubEnv("VAPID_PUBLIC_KEY", "public")
    vi.stubEnv("VAPID_PRIVATE_KEY", "private")
    const { team, ben, chi, id } = await onSale()
    const dayo = await member("dayo@example.com", { fullName: "Dayo Bello" })
    await buy(ben, id)
    await buy(dayo, id)
    await dayo.mutation(api.outings.leave, { id }) // Early, so already refunded
    await buy(chi, id)
    vi.setSystemTime(DAY_BEFORE)
    await chi.mutation(api.outings.leave, { id })
    await team.mutation(api.outings.cancel, { id })

    const newsOf = async (person: Person) =>
      (await person.query(api.news.list, { paginationOpts: FIRST_PAGE })).page.map(({ kind }) => kind)
    expect(await newsOf(chi)).toEqual(["cancelled"])
    expect(await newsOf(ben)).toEqual(["cancelled"])
    expect(await newsOf(dayo)).toEqual([])
    expect(await chi.query(api.news.unread)).toBe(1)
    expect(await view(chi, id)).toMatchObject({
      status: "cancelled", isGoing: false, meetingPoint: null, chatId: null,
      ticket: { refundedAt: DAY_BEFORE.getTime() },
    })
    expect(await chi.query(api.outings.people, { id })).toEqual([])
    const stranger = await member("eze@example.com")
    expect(await view(stranger, id)).toBeNull()

    const sent = await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())
    const alerts = sent.map(({ args }) => args[0]?.about).filter((about) => about?.news === "cancelled")
    expect(alerts).toMatchObject([{ leftIds: [await idOf(chi)] }])
  })

  test("still comes when it falls through after the start, for a week", async () => {
    const { team, ben, chi, id } = await onSale()
    await buy(ben, id)
    vi.setSystemTime(new Date("2027-01-16T13:05:00Z"))
    await t.mutation(internal.outings.close, { id })
    expect(await view(team, id)).toMatchObject({ status: "past", canCancel: true, meetingPoint: null })
    expect(await view(chi, id)).toBeNull()
    expect(await view(ben, id)).toMatchObject({ canCancel: false })
    await expect(ben.mutation(api.outings.cancel, { id })).rejects.toThrow("Only the host")
    await expect(chi.mutation(api.outings.cancel, { id })).rejects.toThrow("isn't available")
    await team.mutation(api.outings.cancel, { id })
    expect(await view(ben, id)).toMatchObject({
      status: "cancelled", ticket: { refundedAt: new Date("2027-01-16T13:05:00Z").getTime() },
    })
    expect(await ben.query(api.outings.mine)).toMatchObject([{ status: "cancelled" }])
    expect(await team.query(api.team.paidHangouts)).toEqual([])
    await expect(team.mutation(api.outings.cancel, { id })).rejects.toThrow()
  })

  test("can't be given a week after the end", async () => {
    const { team, ben, id } = await onSale()
    await buy(ben, id)
    vi.setSystemTime(WEEK_AFTER)
    await t.mutation(internal.outings.close, { id })
    await expect(team.mutation(api.outings.cancel, { id })).rejects.toThrow("isn't available")
    expect(await payments()).toMatchObject([{ amountKobo: 500_000 }])
    expect((await payments())[0].refundedAt).toBeUndefined()
  })

  test("comes when an account is deleted or closed early, and the record stays", async () => {
    const { team, ben, chi, id } = await onSale()
    await buy(ben, id)
    await buy(chi, id)
    const benId = await idOf(ben)
    await ben.mutation(api.accounts.remove, { confirmation: PASSWORD })
    await t.mutation(internal.accounts.eraseRest, { userId: benId })
    await team.mutation(api.team.closeAccount, { userId: await idOf(chi), reason: "scam" })
    expect((await payments()).every(({ refundedAt }) => refundedAt !== undefined)).toBe(true)
    expect(await team.query(api.team.paidHangouts)).toMatchObject([{ paidKobo: 0, guests: [] }])
  })
})

describe("the team", () => {
  test("sees who paid and their tickets as long as they can be refunded", async () => {
    const { team, ben, chi, id } = await onSale()
    await buy(ben, id)
    await buy(chi, id)
    const code = (await view(ben, id))!.ticket!.code
    vi.setSystemTime(DAY_BEFORE)
    await chi.mutation(api.outings.leave, { id })
    const expected = [{ title: plan.title, paidKobo: 1_000_000, guests: [{ name: "Ben Eze", ticket: code }] }]
    expect(await team.query(api.team.paidHangouts)).toMatchObject(expected)
    vi.setSystemTime(new Date("2027-01-16T13:30:00Z"))
    await t.mutation(internal.outings.close, { id })
    expect(await team.query(api.team.paidHangouts)).toMatchObject(expected)
    vi.setSystemTime(WEEK_AFTER.getTime() - 1)
    expect(await team.query(api.team.paidHangouts)).toMatchObject(expected)
    vi.setSystemTime(WEEK_AFTER)
    expect(await team.query(api.team.paidHangouts)).toEqual([])
  })

  test("is the only one who can charge", async () => {
    const { ben, id } = await onSale()
    const half = await signUp("half@example.com")
    for (const [person, message] of [[t, "Log in"], [half, "Finish your profile"], [ben, "Only the Bondii team"]] as const) {
      await expect(person.mutation(api.team.addPaidHangout, plan)).rejects.toThrow(message)
      await expect(person.query(api.team.paidHangouts)).rejects.toThrow(message)
      if (person !== ben) await expect(person.mutation(api.payments.pay, { id, card: "works", priceKobo: 500_000 })).rejects.toThrow(message)
    }
    // A member who adds a price to their own hangout is stopped before anything is saved.
    await expect(ben.mutation(api.outings.propose, plan as never)).rejects.toThrow()
  })

  test("sets a sensible price in whole naira", async () => {
    const team = await teamMember()
    for (const priceNaira of [0, -5000, 499, 100_001, 1500.5, NaN, Infinity]) {
      await expect(team.mutation(api.team.addPaidHangout, { ...plan, priceNaira })).rejects.toThrow("Choose a price")
    }
    await expect(
      team.mutation(api.team.addPaidHangout, { ...plan, title: "Call 0803 123 4567" })
    ).rejects.toThrow()
  })
})
