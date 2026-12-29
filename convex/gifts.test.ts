import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { FIRST_PAGE, matched, member, PASSWORD, signUp, t, teamMember } from "../tests/app"
import { GIFTS } from "../lib/gifts"

type Person = Awaited<ReturnType<typeof member>>

const flowers = { gift: "flowers", card: "works", priceKobo: 100_000, key: "one" } as const
const rows = () => t.run((ctx) => ctx.db.query("gifts").collect())
const messagesOf = async (person: Person, roomId: Id<"rooms">) =>
  (await person.query(api.chats.messages, { roomId, paginationOpts: FIRST_PAGE })).page

describe("gifts", () => {
  test("show in the chat for both, and the payment is written down", async () => {
    const { ada, ben, adaId, benId, roomId } = await matched()
    await ada.mutation(api.gifts.send, { roomId, ...flowers })
    expect(await messagesOf(ada, roomId)).toMatchObject([{ gift: "flowers", isMine: true }])
    expect(await messagesOf(ben, roomId)).toMatchObject([
      { gift: "flowers", body: "Sent flowers", isMine: false, author: { name: "Ada" } },
    ])
    expect((await ben.query(api.chats.list))[0]).toMatchObject({ preview: "Sent flowers", unread: 1 })
    expect((await ada.query(api.chats.list))[0]).toMatchObject({ preview: "You: Sent flowers", unread: 0 })
    expect(await rows()).toMatchObject([
      { fromId: adaId, toId: benId, gift: "flowers", amountKobo: 100_000, provider: "test" },
    ])
  })

  test("each kind can be sent, at its own price", async () => {
    const { ada, roomId } = await matched()
    for (const { id, priceKobo } of GIFTS) {
      await ada.mutation(api.gifts.send, { roomId, gift: id, card: "works", priceKobo, key: id })
    }
    expect((await rows()).map(({ gift, amountKobo }) => ({ id: gift, priceKobo: amountKobo }))).toEqual(
      GIFTS.map(({ id, priceKobo }) => ({ id, priceKobo }))
    )
  })

  test("two taps send and charge one gift, and another person's key changes nothing", async () => {
    const { ada, ben, roomId } = await matched()
    const tap = () => ada.mutation(api.gifts.send, { roomId, ...flowers })
    await Promise.all([tap(), tap()])
    await tap()
    expect(await rows()).toHaveLength(1)
    expect(await messagesOf(ada, roomId)).toHaveLength(1)
    await ben.mutation(api.gifts.send, { roomId, ...flowers })
    await ada.mutation(api.gifts.send, { roomId, ...flowers, key: "two" })
    expect(await rows()).toHaveLength(3)
  })

  test("nothing is sent when the bank says no, and the same gift can be tried again", async () => {
    const { ada, roomId } = await matched()
    expect(await ada.mutation(api.gifts.send, { roomId, ...flowers, card: "declined" })).toBe("declined")
    expect(await rows()).toEqual([])
    expect(await messagesOf(ada, roomId)).toEqual([])
    expect(await ada.mutation(api.gifts.send, { roomId, ...flowers })).toBe("paid")
    expect(await rows()).toHaveLength(1)
  })

  test("trying card after card stops at the limit", async () => {
    const { ada, roomId } = await matched()
    const tryCard = () => ada.mutation(api.gifts.send, { roomId, ...flowers, card: "declined" })
    let tries = 0
    await expect((async () => { for (; tries < 100; tries++) await tryCard() })()).rejects.toThrow()
    expect(tries).toBe(5)
    expect(await rows()).toEqual([])
  })

  test("nobody pays a price they didn't see, or sends something that isn't a gift", async () => {
    const { ada, roomId } = await matched()
    for (const priceKobo of [0, -100_000, 50_000, NaN]) {
      await expect(ada.mutation(api.gifts.send, { roomId, ...flowers, priceKobo })).rejects.toThrow(
        "price has changed"
      )
    }
    for (const key of ["", "k".repeat(101)]) {
      await expect(ada.mutation(api.gifts.send, { roomId, ...flowers, key })).rejects.toThrow("try again")
    }
    await expect(
      ada.mutation(api.gifts.send, { roomId, ...flowers, gift: "car" as never })
    ).rejects.toThrow()
    expect(await rows()).toEqual([])
  })

  test("are only for two people who like each other", async () => {
    const { ada, ben, adaId, roomId } = await matched()
    const eve = await member("eve@example.com")
    const half = await signUp("half@example.com")
    for (const [person, message] of [
      [t, "Log in"], [half, "Finish your profile"], [eve, "isn't available"],
    ] as const) {
      await expect(person.mutation(api.gifts.send, { roomId, ...flowers })).rejects.toThrow(message)
    }
    await ben.mutation(api.people.choose, { userId: adaId, choice: "none" })
    await expect(ada.mutation(api.gifts.send, { roomId, ...flowers })).rejects.toThrow("both like each other")
    await ben.mutation(api.people.choose, { userId: adaId, choice: "like" })
    await ben.mutation(api.safety.block, { userId: adaId })
    await expect(ada.mutation(api.gifts.send, { roomId, ...flowers })).rejects.toThrow("isn't available")
    expect(await rows()).toEqual([])
  })

  test("don't work in a community", async () => {
    const ada = await member("ada@example.com")
    const roomId = await t.run((ctx) =>
      ctx.db.insert("rooms", {
        kind: "community", name: "Readers", description: "Books", topic: "Books", memberCount: 0, messageCount: 0,
      })
    )
    await ada.mutation(api.communities.join, { roomId })
    await expect(ada.mutation(api.gifts.send, { roomId, ...flowers })).rejects.toThrow("only for private chats")
  })

  test("five in a day is the most", async () => {
    const { ada, roomId } = await matched()
    const send = (key: number) => ada.mutation(api.gifts.send, { roomId, ...flowers, key: `${key}` })
    for (let key = 1; key <= 5; key++) await send(key)
    await expect(send(6)).rejects.toThrow("a lot of gifts today")
    expect(await rows()).toHaveLength(5)
    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000)
    await send(6)
    expect(await rows()).toHaveLength(6)
  })

  test("can be reported and taken down like any message", async () => {
    const { ada, ben, adaId, roomId } = await matched()
    await ada.mutation(api.gifts.send, { roomId, ...flowers })
    const [{ _id: messageId }] = await messagesOf(ben, roomId)
    await ben.mutation(api.safety.report, { userId: adaId, messageId, reason: "harassment", details: "" })
    const team = await teamMember()
    const [report] = await team.query(api.team.reports)
    expect(report).toMatchObject({ message: { body: "Sent flowers", canRemove: true } })
    await team.mutation(api.team.removeReportedMessage, { reportId: report._id })
    expect(await messagesOf(ben, roomId)).toEqual([])
    expect(await rows()).toHaveLength(1)
  })

  test("the payment stays when the sender deletes their account", async () => {
    const { ada, adaId, roomId } = await matched()
    await ada.mutation(api.gifts.send, { roomId, ...flowers })
    expect(await ada.mutation(api.accounts.remove, { confirmation: PASSWORD })).toBe("deleted")
    await t.mutation(internal.accounts.eraseRest, { userId: adaId })
    expect(await t.run((ctx) => ctx.db.query("messages").collect())).toEqual([])
    expect(await rows()).toHaveLength(1)
  })
})
