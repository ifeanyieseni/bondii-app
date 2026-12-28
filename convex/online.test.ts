import { describe, expect, test, vi } from "vitest"
import { api, components } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { matched, PASSWORD, pair, t, type signUp } from "../tests/app"

type Person = Awaited<ReturnType<typeof signUp>>

/** What this person sees, in the chat and in the list of chats. They must agree. */
async function seesOnline(person: Person, roomId: Id<"rooms">) {
  const inChat = (await person.query(api.chats.get, { id: roomId }))!.isOnline
  const inList = (await person.query(api.chats.list)).find((chat) => chat.roomId === roomId)!.isOnline
  expect(inList).toBe(inChat)
  return inChat
}
const recordsOf = (userId: string) =>
  t.query((ctx) => ctx.runQuery(components.presence.public.listUser, { userId }))

describe("who is online", () => {
  test("shows to the person you chat with, until you leave", async () => {
    const { ada, ben, roomId } = await matched()
    expect(await seesOnline(ada, roomId)).toBe(false)
    await ben.mutation(api.online.beat)
    expect(await seesOnline(ada, roomId)).toBe(true)
    expect(await seesOnline(ben, roomId)).toBe(false) // Ada isn't here herself
    await ben.mutation(api.online.leave)
    expect(await seesOnline(ada, roomId)).toBe(false)
  })

  test("ends by itself when a phone goes quiet, and not before", async () => {
    const { ada, ben, roomId } = await matched()
    await ben.mutation(api.online.beat)
    const pass = async (seconds: number) => {
      for (let step = 0; step < seconds; step += 10) {
        vi.advanceTimersByTime(10_000)
        await t.finishInProgressScheduledFunctions()
      }
    }
    await pass(60)
    await ben.mutation(api.online.beat)
    await pass(120)
    expect(await seesOnline(ada, roomId)).toBe(true)
    await pass(60)
    expect(await seesOnline(ada, roomId)).toBe(false)
  })

  test("is only for two people who like each other", async () => {
    const { ada, ben, adaId, benId, roomId } = await matched()
    await ben.mutation(api.online.beat)
    await ada.mutation(api.people.choose, { userId: benId, choice: "none" })
    expect(await seesOnline(ada, roomId)).toBe(false)
    await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
    expect(await seesOnline(ada, roomId)).toBe(true)
    await ben.mutation(api.people.choose, { userId: adaId, choice: "none" })
    expect(await seesOnline(ada, roomId)).toBe(false)
  })

  test("stops at once for someone who hides it, and stays off", async () => {
    const { ada, ben, benId, roomId } = await matched()
    await ben.mutation(api.online.beat)
    await ben.mutation(api.online.setShown, { isShown: false })
    expect(await seesOnline(ada, roomId)).toBe(false)
    expect(await recordsOf(benId)).toEqual([])
    await ben.mutation(api.online.beat)
    expect(await recordsOf(benId)).toEqual([])
    expect((await ben.query(api.profiles.mine)).showsOnline).toBe(false)

    await ben.mutation(api.online.setShown, { isShown: true })
    await ben.mutation(api.online.beat)
    expect(await seesOnline(ada, roomId)).toBe(true)
  })

  test("is hidden during a break", async () => {
    const { ada, ben, roomId } = await matched()
    await ben.mutation(api.online.beat)
    await ben.mutation(api.accounts.setPaused, { isPaused: true })
    expect(await seesOnline(ada, roomId)).toBe(false)
  })

  test("leaves nothing behind when the account is deleted", async () => {
    const { ben, benId } = await pair()
    await ben.mutation(api.online.beat)
    expect(await recordsOf(benId)).toHaveLength(1)
    expect(await ben.mutation(api.accounts.remove, { confirmation: PASSWORD })).toBe("deleted")
    expect(await recordsOf(benId)).toEqual([])
  })
})
