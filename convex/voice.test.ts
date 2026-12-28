import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { addPhoto, FIRST_PAGE, matched, member, PASSWORD, t, teamMember, type signUp } from "../tests/app"

type Person = Awaited<ReturnType<typeof signUp>>

const WEEK = 7 * 24 * 60 * 60 * 1000 + 60_000 // And a minute, as the chat opens during this one
const record = (type = "audio/mp4") => addPhoto(type)
const isStored = (id: Id<"_storage">) => t.run(async (ctx) => (await ctx.db.system.get("_storage", id)) !== null)
const messagesOf = async (person: Person, roomId: Id<"rooms">) =>
  (await person.query(api.chats.messages, { roomId, paginationOpts: FIRST_PAGE })).page

/** Two people whose first week is over, and one voice note from Ben. */
async function talking() {
  const people = await matched()
  vi.setSystemTime(Date.now() + WEEK)
  const { ben, roomId } = people
  const storageId = await record()
  await ben.mutation(api.voice.send, { roomId, storageId, seconds: 12 })
  const [message] = await messagesOf(people.ada, roomId)
  return { ...people, storageId, message }
}

describe("voice notes", () => {
  test("reach the other person, and nobody else", async () => {
    const { ada, roomId, message } = await talking()
    expect(message).toMatchObject({ body: "Voice note, 0:12", isMine: false, voice: { seconds: 12 } })
    expect(message.voice!.url).toMatch(/^http/)
    expect((await ada.query(api.chats.list))[0]).toMatchObject({ preview: "Voice note, 0:12", unread: 1 })
    const eve = await member("eve@example.com")
    await expect(messagesOf(eve, roomId)).rejects.toThrow("isn't available")
    await expect(eve.mutation(api.voice.createUploadUrl, { roomId })).rejects.toThrow("isn't available")
    await expect(
      eve.mutation(api.voice.send, { roomId, storageId: await record(), seconds: 3 })
    ).rejects.toThrow("isn't available")
  })

  test("open after a week, like phone numbers", async () => {
    const { ada, roomId } = await matched()
    const storageId = await record()
    const attempts = [
      () => ada.mutation(api.voice.createUploadUrl, { roomId }),
      () => ada.mutation(api.voice.send, { roomId, storageId, seconds: 3 }),
    ]
    for (const attempt of attempts) await expect(attempt()).rejects.toThrow("open here on Sun, 17 Jan 2027")
    vi.setSystemTime(Date.now() + WEEK)
    for (const attempt of attempts) await attempt()
  })

  test("need two people who still like each other", async () => {
    const { ada, ben, adaId, roomId } = await talking()
    await ben.mutation(api.people.choose, { userId: adaId, choice: "none" })
    await expect(ada.mutation(api.voice.createUploadUrl, { roomId })).rejects.toThrow("both like each other")
    await expect(
      ada.mutation(api.voice.send, { roomId, storageId: await record(), seconds: 3 })
    ).rejects.toThrow("both like each other")
  })

  test("never go in a community", async () => {
    const ada = await member("ada@example.com")
    const roomId: Id<"rooms"> = await t.mutation(internal.communities.create, {
      name: "Picnics", description: "Days out", topic: "Outings",
    })
    await ada.mutation(api.communities.join, { roomId })
    vi.setSystemTime(Date.now() + WEEK)
    await expect(ada.mutation(api.voice.createUploadUrl, { roomId })).rejects.toThrow("only for private chats")
    await expect(
      ada.mutation(api.voice.send, { roomId, storageId: await record(), seconds: 3 })
    ).rejects.toThrow("only for private chats")
  })

  test("must be a fresh recording of up to a minute", async () => {
    const { ada, ben, roomId, storageId } = await talking()
    const send = (id: Id<"_storage">, seconds = 5) =>
      ada.mutation(api.voice.send, { roomId, storageId: id, seconds })
    await expect(send(storageId)).rejects.toThrow("can't be used") // Ben's, sent already
    const photo = (await ben.query(api.profiles.mine)).photos[0].id
    await expect(send(photo)).rejects.toThrow("can't be used")
    for (const type of ["image/jpeg", "text/html", "audio/mp4x"]) {
      await expect(send(await record(type))).rejects.toThrow("can't be used")
    }
    const fresh = await record("audio/webm;codecs=opus")
    for (const seconds of [0, -1, 1.5, NaN]) await expect(send(fresh, seconds)).rejects.toThrow("too short")
    await expect(send(fresh, 61)).rejects.toThrow("under a minute")
    await send(fresh, 60)
  })
})

describe("a reported voice note", () => {
  const report = async (person: Person, userId: Id<"users">, messageId: Id<"messages">) => {
    await person.mutation(api.safety.report, { userId, messageId, reason: "sexual", details: "" })
    const team = await teamMember()
    const [found] = await team.query(api.team.reports)
    return { team, reportId: found._id, found }
  }

  test("can be heard by the team", async () => {
    const { ada, benId, message, storageId } = await talking()
    const { team, reportId, found } = await report(ada, benId, message._id)
    expect(found.message).toMatchObject({ canRemove: true, voice: { seconds: 12 } })
    expect(found.message!.voice!.url).toMatch(/^http/)
    await team.mutation(api.team.resolveReport, { reportId })
    expect(await isStored(storageId)).toBe(true) // Still in the chat
  })

  test("goes for good once it is removed and the report is done", async () => {
    const { ada, benId, roomId, message, storageId } = await talking()
    const { team, reportId } = await report(ada, benId, message._id)
    await team.mutation(api.team.removeReportedMessage, { reportId })
    expect(await messagesOf(ada, roomId)).toEqual([])
    expect(await isStored(storageId)).toBe(true)
    await team.mutation(api.team.resolveReport, { reportId })
    expect(await isStored(storageId)).toBe(false)
  })

  test("outlives its sender's account until the team has dealt with it", async () => {
    const { ada, ben, benId, message, storageId } = await talking()
    const { team, reportId } = await report(ada, benId, message._id)
    await ben.mutation(api.accounts.remove, { confirmation: PASSWORD })
    await t.finishAllScheduledFunctions(vi.runAllTimers)
    expect(await t.run((ctx) => ctx.db.get("messages", message._id))).toBeNull()
    expect(await isStored(storageId)).toBe(true)
    await team.mutation(api.team.resolveReport, { reportId })
    expect(await isStored(storageId)).toBe(false)
  })
})

test("deleting an account deletes the recordings on both sides of a private chat", async () => {
  const { ada, ben, roomId, storageId } = await talking()
  const mine = await record()
  await ada.mutation(api.voice.send, { roomId, storageId: mine, seconds: 4 })
  await ben.mutation(api.accounts.remove, { confirmation: PASSWORD })
  await t.finishAllScheduledFunctions(vi.runAllTimers)
  expect([await isStored(storageId), await isStored(mine)]).toEqual([false, false])
})
