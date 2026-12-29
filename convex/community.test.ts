import type { FunctionReturnType } from "convex/server"
import { describe, expect, test } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { addPhoto, answers, codeFor, FIRST_PAGE, idOf, matched, member, pair, signUp, startSignUp, t, teamMember } from "../tests/app"

type Member = Awaited<ReturnType<typeof member>>

const addCommunity = (name = "Picnics") =>
  t.mutation(internal.communities.create, { name, description: "Days out", topic: "Outings" })
const bodies = async (person: Member, roomId: Id<"rooms">) =>
  (await person.query(api.chats.messages, { roomId, paginationOpts: FIRST_PAGE })).page.map(
    (message) => message.body
  )
/** Everyone Explore would show, page after page, the way the app loads them. */
async function explore(person: Member, filters = {}, numItems = FIRST_PAGE.numItems) {
  const names: string[] = []
  let cursor: string | null = null
  for (let page = 0; page < 30; page++) {
    const result: FunctionReturnType<typeof api.people.list> = await person.query(api.people.list, {
      paginationOpts: { numItems, cursor },
      ...filters,
    })
    names.push(...result.page.map((item) => item.name))
    if (result.isDone) return names
    cursor = result.continueCursor
  }
  throw new Error("Explore never ended")
}

describe("who can get in", () => {
  test("visitors and half-finished accounts reach nothing", async () => {
    const roomId = await addCommunity()
    const { adaId: userId } = await pair()
    const storageId = await addPhoto("audio/mp4")
    const half = await signUp("half@example.com")
    const paginationOpts = FIRST_PAGE
    for (const [person, message] of [
      [t, "Log in"],
      [half, "Finish your profile"],
    ] as const) {
      for (const attempt of [
        () => person.query(api.people.list, { paginationOpts }),
        () => person.query(api.people.get, { id: userId }),
        () => person.query(api.people.likes, { direction: "received", paginationOpts }),
        () => person.mutation(api.people.choose, { userId, choice: "like" }),
        () => person.query(api.communities.list),
        () => person.query(api.communities.get, { id: roomId }),
        () => person.query(api.communities.members, { roomId, paginationOpts }),
        () => person.mutation(api.communities.join, { roomId }),
        () => person.mutation(api.communities.leave, { roomId }),
        () => person.query(api.chats.list),
        () => person.query(api.chats.unreadChats),
        () => person.query(api.chats.get, { id: roomId }),
        () => person.query(api.chats.messages, { roomId, paginationOpts }),
        () => person.mutation(api.chats.send, { roomId, body: "Hi" }),
        () => person.mutation(api.chats.markRead, { roomId }),
        () => person.mutation(api.voice.createUploadUrl, { roomId }),
        () => person.mutation(api.voice.send, { roomId, storageId, seconds: 1 }),
        () => person.query(api.game.get, { roomId }),
        () => person.mutation(api.game.answer, { roomId, questionId: "food", answer: null }),
        () => person.mutation(api.safety.block, { userId }),
        () => person.mutation(api.safety.unblock, { userId }),
        () => person.query(api.safety.blocked),
        () => person.mutation(api.safety.report, { userId, reason: "other", details: "" }),
        () => person.query(api.profiles.mine),
        () => person.query(api.accounts.confirmsWithPassword),
        () => person.mutation(api.accounts.setPaused, { isPaused: true }),
        () => person.mutation(api.online.beat),
        () => person.mutation(api.online.leave),
        () => person.mutation(api.online.setShown, { isShown: true }),
        () => person.mutation(api.accounts.remove, { confirmation: "x" }),
      ]) {
        await expect(attempt()).rejects.toThrow(message)
      }
    }
  })

  test("other members never get a phone number, birthday or surname", async () => {
    const { ada, benId } = await matched()
    const roomId = await addCommunity()
    await ada.mutation(api.communities.join, { roomId })
    const seen = JSON.stringify([
      await ada.query(api.people.get, { id: benId }),
      await ada.query(api.people.likes, { direction: "sent", paginationOpts: FIRST_PAGE }),
      await ada.query(api.chats.list),
      await ada.query(api.communities.members, { roomId, paginationOpts: FIRST_PAGE }),
    ])
    expect(seen).toContain("Ben")
    for (const secret of ["Eze", "+234", "1998-05-20"]) expect(seen).not.toContain(secret)
  })
})

describe("finding people", () => {
  test("shows others, filtered, until you answer", async () => {
    const { ada, benId } = await pair()
    await member("chi@example.com", { fullName: "Chi Ade", birthDate: "1980-01-01" })
    expect(await explore(ada)).toEqual(["Chi", "Ben"])
    expect(await explore(ada, { gender: "male" })).toEqual(["Ben"])
    expect(await explore(ada, { minAge: 40 })).toEqual(["Chi"])
    expect(await explore(ada, { maxAge: 40 })).toEqual(["Ben"])
    expect(await explore(ada, { country: "Ghana" })).toEqual([])
    await ada.mutation(api.people.choose, { userId: benId, choice: "pass" })
    expect(await explore(ada)).toEqual(["Chi"])
    await ada.mutation(api.people.choose, { userId: benId, choice: "none" })
    expect(await explore(ada)).toEqual(["Chi", "Ben"])
  })

  test("your state comes first, then your country, then everyone else", async () => {
    const ada = await member("ada@example.com", { fullName: "Ada Obi", region: "Lagos" })
    const people = [
      ["Lola", "Nigeria", "Lagos"],
      ["Kofi", "Ghana", "Accra"],
      ["Emeka", "Nigeria", "Enugu"],
      ["Lanre", "Nigeria", "Lagos"],
      ["Wanjiru", "Kenya", "Lagos"], // The same name in another country isn't near
      ["Kunle", "Nigeria", "Kano"],
    ]
    for (const [name, country, region] of people) {
      await member(`${name}@example.com`, { fullName: `${name} Test`, country, region })
    }
    const nearestFirst = ["Lanre", "Lola", "Kunle", "Emeka", "Wanjiru", "Kofi"]
    for (const pageSize of [1, 2, 3, 20]) {
      expect(await explore(ada, {}, pageSize)).toEqual(nearestFirst)
    }
    expect(await explore(ada, { country: "Nigeria" })).toEqual(nearestFirst.slice(0, 4))
    expect(await explore(ada, { country: "Ghana" })).toEqual(["Kofi"])
    expect(await explore(ada, { country: "Nigeria", region: "Lagos" })).toEqual(["Lanre", "Lola"])
    expect(await explore(ada, { country: "Nigeria", region: "Enugu" })).toEqual(["Emeka"])
    expect(await explore(ada, { country: "Nigeria", region: "Oyo" })).toEqual([])
  })

  test("For you puts shared interests first, but never someone further away", async () => {
    const ada = await member("ada@example.com", { interests: ["Cooking", "Chess", "Art"] })
    const people: [string, string, string[]][] = [
      ["Two", "Lagos", ["Chess", "Art"]],
      ["Far", "Enugu", ["Cooking", "Chess", "Art"]],
      ["None", "Lagos", ["Tech"]],
      ["One", "Lagos", ["Tech", "Art"]],
    ]
    for (const [name, region, interests] of people) {
      await member(`${name}@example.com`, { fullName: `${name} Test`, region, interests })
    }
    expect(await explore(ada, { forYou: true })).toEqual(["Two", "One", "None", "Far"])
    expect(await explore(ada)).toEqual(["One", "None", "Two", "Far"])
  })

  test("moving to another state changes who comes first", async () => {
    const { ada, adaId } = await pair()
    await member("emeka@example.com", { fullName: "Emeka Test", region: "Enugu" })
    await member("lola@example.com", { fullName: "Lola Test" })
    expect(await explore(ada)).toEqual(["Lola", "Ben", "Emeka"])
    await t.run(async (ctx) => {
      const mine = await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", adaId)).unique()
      await ctx.db.patch("profiles", mine!._id, { region: "Enugu" })
    })
    expect(await explore(ada)).toEqual(["Emeka", "Lola", "Ben"])
  })

  test("refuses a state without its country, and a made-up place in the list", async () => {
    const { ada } = await pair()
    await expect(explore(ada, { region: "Lagos" })).rejects.toThrow("Choose a country first")
    for (const cursor of ["nonsense", "9:x", "2!x"]) {
      const paginationOpts = { numItems: 5, cursor }
      await expect(ada.query(api.people.list, { paginationOpts })).rejects.toThrow("Start again")
    }
  })

  test("a chat opens only when both like each other, and only one", async () => {
    const { ada, ben, adaId, benId } = await pair()
    expect(await ada.mutation(api.people.choose, { userId: benId, choice: "like" })).toBeNull()
    expect(await ada.query(api.chats.list)).toEqual([])
    const received = await ben.query(api.people.likes, { direction: "received", paginationOpts: FIRST_PAGE })
    expect(received.page).toMatchObject([{ name: "Ada", roomId: null }])
    const roomId = await ben.mutation(api.people.choose, { userId: adaId, choice: "like" })
    expect(roomId).not.toBeNull()
    expect(await ada.mutation(api.people.choose, { userId: benId, choice: "like" })).toBe(roomId)
    expect(await ada.query(api.chats.list)).toMatchObject([{ roomId, name: "Ben", unread: 0 }])
    expect(await t.run((ctx) => ctx.db.query("choices").collect())).toHaveLength(2)
  })

  test("nobody can like themselves", async () => {
    const { ada, adaId } = await pair()
    await expect(
      ada.mutation(api.people.choose, { userId: adaId, choice: "like" })
    ).rejects.toThrow("your own profile")
  })
})

describe("one-to-one chat", () => {
  test("goes both ways, in order, with unread counts", async () => {
    const { ada, ben, roomId } = await matched()
    await ada.mutation(api.chats.send, { roomId, body: "  Hello Ben " })
    await ada.mutation(api.chats.send, { roomId, body: "How was church?" })
    expect(await ben.query(api.chats.unreadChats)).toBe(1)
    expect(await ben.query(api.chats.list)).toMatchObject([{ unread: 2, preview: "How was church?" }])
    expect(await ada.query(api.chats.list)).toMatchObject([{ unread: 0, preview: "You: How was church?" }])
    await ben.mutation(api.chats.markRead, { roomId })
    expect(await ben.query(api.chats.unreadChats)).toBe(0)
    await ben.mutation(api.chats.send, { roomId, body: "Lovely" })
    expect(await bodies(ada, roomId)).toEqual(["Lovely", "How was church?", "Hello Ben"])
    expect(await bodies(ben, roomId)).toEqual(await bodies(ada, roomId))
  })

  test("is closed to everyone else", async () => {
    const { ada, roomId } = await matched()
    await ada.mutation(api.chats.send, { roomId, body: "Private" })
    const nosy = await member("nosy@example.com")
    expect(await nosy.query(api.chats.get, { id: roomId })).toBeNull()
    await expect(bodies(nosy, roomId)).rejects.toThrow("isn't available")
    await expect(nosy.mutation(api.chats.send, { roomId, body: "Hi" })).rejects.toThrow("isn't available")
    await expect(nosy.mutation(api.communities.join, { roomId })).rejects.toThrow("isn't available")
    await expect(
      nosy.query(api.communities.members, { roomId, paginationOpts: FIRST_PAGE })
    ).rejects.toThrow("Join this community")
    expect(await nosy.query(api.communities.get, { id: roomId })).toBeNull()
  })

  test("can be read but not written to after someone takes their like back", async () => {
    const { ada, ben, benId, roomId } = await matched()
    await ben.mutation(api.chats.send, { roomId, body: "Hi" })
    await ada.mutation(api.people.choose, { userId: benId, choice: "none" })
    await expect(ben.mutation(api.chats.send, { roomId, body: "Hello?" })).rejects.toThrow("both like")
    expect((await ben.query(api.chats.get, { id: roomId }))?.canSend).toBe(false)
    expect(await bodies(ben, roomId)).toEqual(["Hi"])
  })

  test("refuses empty, very long and very fast messages", async () => {
    const { ada, roomId } = await matched()
    const send = (body: string) => ada.mutation(api.chats.send, { roomId, body })
    await expect(send("  ")).rejects.toThrow("Type a message")
    await expect(send("a".repeat(2001))).rejects.toThrow("under 2000")
    const flood = async () => {
      for (let i = 0; i < 25; i++) await send(`Hi ${i}`)
    }
    await expect(flood()).rejects.toThrow("very quickly")
  })

  test("a wrong link gives nothing instead of an error", async () => {
    const { ada, adaId } = await pair()
    expect(await ada.query(api.chats.get, { id: "999" })).toBeNull()
    expect(await ada.query(api.chats.get, { id: adaId })).toBeNull()
    expect(await ada.query(api.people.get, { id: "999" })).toBeNull()
  })
})

describe("communities", () => {
  test("open up once you join, and close when you leave", async () => {
    const roomId = await addCommunity()
    const { ada, ben } = await pair()
    await ada.mutation(api.communities.join, { roomId })
    await ada.mutation(api.communities.join, { roomId })
    await ada.mutation(api.chats.send, { roomId, body: "Who is coming?" })
    await expect(bodies(ben, roomId)).rejects.toThrow("isn't available")
    await expect(ben.mutation(api.chats.send, { roomId, body: "Me" })).rejects.toThrow("isn't available")

    await ben.mutation(api.communities.join, { roomId })
    expect(await ben.query(api.chats.list)).toMatchObject([
      { name: "Picnics", unread: 0, preview: "Ada: Who is coming?" },
    ])
    await ben.mutation(api.chats.send, { roomId, body: "Me" })
    expect(await bodies(ada, roomId)).toEqual(["Me", "Who is coming?"])
    expect(await ada.query(api.communities.list)).toMatchObject([{ memberCount: 2, isMember: true }])

    await ben.mutation(api.communities.leave, { roomId })
    await ben.mutation(api.communities.leave, { roomId })
    expect(await ben.query(api.communities.get, { id: roomId })).toMatchObject({
      memberCount: 1,
      isMember: false,
    })
    await expect(bodies(ben, roomId)).rejects.toThrow("isn't available")
  })

  test("starters are added once", async () => {
    await t.mutation(internal.communities.addStarters)
    await t.mutation(internal.communities.addStarters)
    const { ada } = await pair()
    expect(await ada.query(api.communities.list)).toHaveLength(5)
  })
})

describe("staying safe", () => {
  test("a block hides both people from each other everywhere, and can be undone", async () => {
    const { ada, ben, adaId, benId, roomId } = await matched()
    const communityId = await addCommunity()
    for (const person of [ada, ben]) {
      await person.mutation(api.communities.join, { roomId: communityId })
    }
    await ben.mutation(api.chats.send, { roomId: communityId, body: "Hello all" })
    await ada.mutation(api.safety.block, { userId: benId })

    for (const [person, otherId] of [[ada, benId], [ben, adaId]] as const) {
      expect(await person.query(api.people.get, { id: otherId })).toBeNull()
      expect(await explore(person)).toEqual([])
      expect(await person.query(api.chats.get, { id: roomId })).toBeNull()
      expect((await person.query(api.chats.list)).map((chat) => chat.name)).toEqual(["Picnics"])
      await expect(person.mutation(api.chats.send, { roomId, body: "Hi" })).rejects.toThrow("isn't available")
      await expect(
        person.mutation(api.people.choose, { userId: otherId, choice: "like" })
      ).rejects.toThrow("isn't available")
    }
    expect(await bodies(ada, communityId)).toEqual([])
    expect((await ada.query(api.chats.list))[0].preview).toBeNull()
    expect(await bodies(ben, communityId)).toEqual(["Hello all"])

    expect(await ada.query(api.safety.blocked)).toEqual([{ userId: benId, name: "Ben" }])
    expect(await ben.query(api.safety.blocked)).toEqual([])
    await ben.mutation(api.safety.unblock, { userId: adaId }) // Not theirs to undo
    expect(await ben.query(api.people.get, { id: adaId })).toBeNull()
    await ada.mutation(api.safety.unblock, { userId: benId })
    expect(await ada.query(api.people.get, { id: benId })).toMatchObject({ liked: false, likesYou: false })
    expect((await ada.query(api.chats.get, { id: roomId }))?.canSend).toBe(false)
  })

  test("an explicit message is never delivered and closes the account", async () => {
    const { ada, ben, benId, roomId } = await matched()
    await ben.mutation(api.chats.send, { roomId, body: "Hi" })
    expect(await ben.mutation(api.chats.send, { roomId, body: "send nudes" })).toBe("closed")
    expect((await ben.query(api.users.me))?.isClosed).toBe(true)
    await expect(ben.query(api.chats.list)).rejects.toThrow("account is closed")
    await expect(ben.mutation(api.profiles.createUploadUrl)).rejects.toThrow("account is closed")
    expect(await ada.query(api.chats.list)).toEqual([])
    expect(await ada.query(api.people.get, { id: benId })).toBeNull()
    const team = await teamMember()
    expect(await team.query(api.team.reports)).toMatchObject([
      {
        person: { name: "Ben Eze", isClosed: true },
        reason: "Sexual content",
        reporterName: "Bondii's word check",
        message: { body: "send nudes", canRemove: false },
      },
    ])
    expect(await team.query(api.team.closedAccounts)).toMatchObject([
      { userId: benId, reason: "Sexual content in a message" },
    ])
    await startSignUp("ben@example.com")
    expect(await codeFor("ben@example.com")).toBeNull() // The email says there is an account already

    await team.mutation(api.team.reopenAccount, { userId: benId })
    expect(await bodies(ada, roomId)).toEqual(["Hi"])
  })

  test("reports only take a message you could see, from the person you name", async () => {
    const { ada, ben, adaId, benId, roomId } = await matched()
    await ben.mutation(api.chats.send, { roomId, body: "Send me airtime" })
    const messageId = (await t.run((ctx) => ctx.db.query("messages").first()))!._id
    const nosy = await member("nosy@example.com")
    const report = { userId: benId, messageId, reason: "scam" as const, details: " Twice " }
    await expect(nosy.mutation(api.safety.report, report)).rejects.toThrow("isn't available")
    await expect(ada.mutation(api.safety.report, { ...report, userId: adaId })).rejects.toThrow("yourself")
    await expect(
      ada.mutation(api.safety.report, { ...report, userId: await idOf(nosy) })
    ).rejects.toThrow("isn't available")
    await ada.mutation(api.safety.report, report)
    const team = await teamMember()
    const [saved] = await team.query(api.team.reports)
    expect(saved).toMatchObject({ details: "Twice", reporterName: "Ada Obi", message: { body: "Send me airtime" } })

    await team.mutation(api.team.removeReportedMessage, { reportId: saved._id })
    await team.mutation(api.team.resolveReport, { reportId: saved._id })
    expect(await bodies(ada, roomId)).toEqual([])
    expect((await ada.query(api.chats.list))[0].preview).toBeNull()
    expect(await team.query(api.team.reports)).toEqual([])
  })

  test("a suggestive message isn't delivered, and the account stays open", async () => {
    const { ada, ben, roomId } = await matched()
    await expect(
      ben.mutation(api.chats.send, { roomId, body: "Netflix and chill at mine?" })
    ).rejects.toThrow("Not sent")
    expect((await ada.query(api.chats.list))[0].preview).toBeNull()
    expect(await ben.mutation(api.chats.send, { roomId, body: "Coffee after church?" })).toBe("sent")
    const team = await teamMember()
    expect(await team.query(api.team.reports)).toEqual([])
  })

  test("a profile can't carry explicit words", async () => {
    const eve = await signUp("eve@example.com")
    await expect(
      eve.mutation(api.profiles.complete, {
        ...answers,
        occupation: "Selling nudes",
        photoIds: [await addPhoto()],
      })
    ).rejects.toThrow("community guidelines")
  })
})
