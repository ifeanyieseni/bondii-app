import { beforeEach, describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import { isPushAddress } from "../lib/push-rules"
import { idOf, member, newMember, signUp, t, teamMember } from "../tests/app"

const { sendNotification } = vi.hoisted(() => ({ sendNotification: vi.fn() }))
vi.mock("web-push", () => ({ sendNotification }))

type Person = Awaited<ReturnType<typeof signUp>>

const device = (name: string) => ({
  endpoint: `https://fcm.googleapis.com/fcm/send/${name}`,
  p256dh: "B".repeat(87),
  auth: "a".repeat(22),
})
const turnOn = (person: Person, name: string) => person.mutation(api.notifications.save, device(name))
const settle = () => t.finishAllScheduledFunctions(vi.runAllTimers)

/** What was sent since the last look, as "device: title | text". */
const sent = async () => {
  await settle()
  const list = sendNotification.mock.calls.map(([to, text]) => {
    const { title, body } = JSON.parse(text)
    return `${to.endpoint.split("/").pop()}: ${title} | ${body}`
  })
  sendNotification.mockClear()
  return list.sort()
}

async function pair() {
  const ada = await member("ada@example.com", { fullName: "Ada Obi" })
  const ben = await member("ben@example.com", { fullName: "Ben Eze" })
  const [adaId, benId] = [await idOf(ada), await idOf(ben)]
  await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
  const roomId = (await ben.mutation(api.people.choose, { userId: adaId, choice: "like" }))!
  await settle() // The likes
  return { ada, ben, adaId, benId, roomId }
}

beforeEach(() => {
  sendNotification.mockReset().mockResolvedValue({})
  vi.stubEnv("VAPID_PUBLIC_KEY", "public")
  vi.stubEnv("VAPID_PRIVATE_KEY", "private")
})

describe("a like", () => {
  async function strangers() {
    const ada = await member("ada@example.com", { fullName: "Ada Obi" })
    const ben = await member("ben@example.com", { fullName: "Ben Eze", gender: "male" })
    const [adaId, benId] = [await idOf(ada), await idOf(ben)]
    await turnOn(ada, "ada")
    await turnOn(ben, "ben")
    await sent()
    const choose = (choice: "like" | "pass" | "none") => ({
      ada: () => ada.mutation(api.people.choose, { userId: benId, choice }),
      ben: () => ben.mutation(api.people.choose, { userId: adaId, choice }),
    })
    return { ada, ben, adaId, benId, choose }
  }

  test("is told once, and then the match to whoever liked first", async () => {
    const { adaId, choose } = await strangers()
    await choose("like").ada()
    await settle()
    expect(JSON.parse(sendNotification.mock.calls[0][1])).toMatchObject({ url: `/people/${adaId}` })
    expect(await sent()).toEqual(["ben: Ada likes you | See their profile"])
    for (const choice of ["none", "like", "pass", "like"] as const) await choose(choice).ada()
    expect(await sent()).toEqual([])

    const roomId = await choose("like").ben()
    await settle()
    expect(JSON.parse(sendNotification.mock.calls[0][1])).toMatchObject({ url: `/chats/${roomId}` })
    expect(await sent()).toEqual(["ada: You and Ben like each other | You can chat now"])
    for (const choice of ["none", "like"] as const) await choose(choice).ben()
    expect(await sent()).toEqual([])
  })

  test("that became a match later is still told", async () => {
    const { ben, choose } = await strangers()
    await choose("like").ada()
    await choose("none").ada()
    await choose("like").ben()
    expect(await sent()).toEqual(["ada: Ben likes you | See their profile"])
    await ben.mutation(api.news.markRead)
    await choose("like").ada()
    expect(await sent()).toEqual(["ben: You and Ada like each other | You can chat now"])
    expect(await ben.query(api.news.unread)).toBe(1)
  })

  test("stays quiet when it was seen, taken back, answered with a pass, or blocked", async () => {
    const { ada, ben, adaId, benId, choose } = await strangers()
    const again = async (before: () => Promise<unknown>) => {
      await t.run(async (ctx) => {
        for (const { _id } of await ctx.db.query("news").collect()) await ctx.db.delete(_id)
      })
      await choose("none").ada()
      await choose("none").ben()
      await choose("like").ada()
      await before()
      return await sent()
    }
    expect(await again(async () => {})).toHaveLength(1)
    expect(await again(() => ben.mutation(api.news.markRead))).toEqual([])
    expect(await again(choose("none").ada)).toEqual([])
    expect(await again(choose("pass").ben)).toEqual([])
    expect(await again(() => ada.mutation(api.accounts.setPaused, { isPaused: true }))).toEqual([])
    await ada.mutation(api.accounts.setPaused, { isPaused: false })
    expect(await again(() => ben.mutation(api.safety.block, { userId: adaId }))).toEqual([])
    await expect(ada.mutation(api.people.choose, { userId: benId, choice: "like" })).rejects.toThrow("isn't available")
  })

  test("a pass is never told", async () => {
    const { choose } = await strangers()
    await choose("pass").ada()
    expect(await sent()).toEqual([])
  })
})

describe("a private message", () => {
  test("reaches every device of the other person, and not the sender", async () => {
    const { ada, ben, roomId } = await pair()
    await turnOn(ada, "ada")
    await turnOn(ben, "ben-phone")
    await turnOn(ben, "ben-laptop")
    await ada.mutation(api.chats.send, { roomId, body: "Hi Ben" })
    await settle()
    expect(JSON.parse(sendNotification.mock.calls[0][1])).toMatchObject({ url: `/chats/${roomId}`, tag: roomId })
    expect(await sent()).toEqual(["ben-laptop: Ada | Hi Ben", "ben-phone: Ada | Hi Ben"])
  })

  test("stays quiet when it was read, removed, or the person was blocked", async () => {
    const { ada, ben, adaId, roomId } = await pair()
    await turnOn(ben, "ben")
    await ada.mutation(api.chats.send, { roomId, body: "Read at once" })
    await ben.mutation(api.chats.markRead, { roomId })
    expect(await sent()).toEqual([])

    await ada.mutation(api.chats.send, { roomId, body: "Taken down" })
    await t.run(async (ctx) => {
      const last = (await ctx.db.query("messages").order("desc").first())!
      await ctx.db.patch(last._id, { removed: true })
    })
    expect(await sent()).toEqual([])

    await ada.mutation(api.chats.send, { roomId, body: "Then blocked" })
    await ben.mutation(api.safety.block, { userId: adaId })
    expect(await sent()).toEqual([])
  })

  test("never carries explicit words, but the team hears about them", async () => {
    const { ada, ben, roomId } = await pair()
    const team = await teamMember()
    await turnOn(ben, "ben")
    await turnOn(team, "team")
    await sent()
    await ada.mutation(api.chats.send, { roomId, body: "send nudes" })
    expect(await sent()).toEqual(["team: Bondii team | There is a new report"])
  })
})

test("a community speaks up once until it is read", async () => {
  const { ada, ben } = await pair()
  const chi = await member("chi@example.com")
  const roomId = await t.mutation(internal.communities.create, { name: "Picnics", description: "x", topic: "y" })
  for (const person of [ada, ben, chi]) await person.mutation(api.communities.join, { roomId })
  await turnOn(ben, "ben")
  await turnOn(chi, "chi")
  await chi.mutation(api.safety.block, { userId: await idOf(ada) })

  await ada.mutation(api.chats.send, { roomId, body: "One" })
  await ada.mutation(api.chats.send, { roomId, body: "Two" })
  expect(await sent()).toEqual(["ben: Picnics | Ada: One"])
  await ada.mutation(api.chats.send, { roomId, body: "Three" })
  expect(await sent()).toEqual([])
  await ben.mutation(api.chats.markRead, { roomId })
  await ada.mutation(api.chats.send, { roomId, body: "Four" })
  expect(await sent()).toEqual(["ben: Picnics | Ada: Four"])
})

describe("a device", () => {
  test("stops with its sign-in, and follows whoever signs in next", async () => {
    const { ada, ben, benId, roomId } = await pair()
    await turnOn(ben, "shared")
    const { components } = await import("./_generated/api")
    await t.run(async (ctx) => {
      const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId: benId })
      await ctx.runMutation(components.auth.public.revokeSessions, {
        sessionIds: sessions.map(({ sessionId }) => sessionId),
      })
    })
    await ada.mutation(api.chats.send, { roomId, body: "Private" })
    expect(await sent()).toEqual([])
    expect(await t.run((ctx) => ctx.db.query("pushDevices").collect())).toEqual([])

    const chi = await member("chi@example.com")
    await turnOn(ada, "shared")
    await turnOn(chi, "shared")
    expect(await t.run((ctx) => ctx.db.query("pushDevices").collect())).toMatchObject([
      { userId: await idOf(chi) },
    ])
  })

  test("is forgotten once its browser says so, but not after a hiccup", async () => {
    const { ada, ben, roomId } = await pair()
    await turnOn(ben, "ben")
    vi.spyOn(console, "error").mockImplementation(() => {})
    const left = async (statusCode: number) => {
      sendNotification.mockRejectedValueOnce(Object.assign(new Error("no"), { statusCode }))
      await ada.mutation(api.chats.send, { roomId, body: "Hi" })
      await settle()
      return (await t.run((ctx) => ctx.db.query("pushDevices").collect())).length
    }
    expect(await left(500)).toBe(1)
    expect(await left(410)).toBe(0)
  })

  test("belongs to one person, who can test it and turn it off", async () => {
    const { ada, ben } = await pair()
    await turnOn(ben, "ben-1")
    await turnOn(ben, "ben-2")
    const { endpoint } = device("ben-1")
    await expect(ada.mutation(api.notifications.test, { endpoint })).rejects.toThrow("Turn notifications on")
    await ada.mutation(api.notifications.remove, { endpoint })
    await ben.mutation(api.notifications.test, { endpoint })
    expect(await sent()).toEqual(["ben-1: Bondii | Notifications are working"])
    await ben.mutation(api.notifications.remove, { endpoint })
    await expect(ben.mutation(api.notifications.test, { endpoint })).rejects.toThrow("Turn notifications on")
    for (let i = 3; i < 15; i++) await turnOn(ben, `ben-${i}`)
    expect(await t.run((ctx) => ctx.db.query("pushDevices").collect())).toHaveLength(10)
  })

  test("must be a real browser address, and its owner a member", async () => {
    const ada = await member("ada@example.com")
    const half = await signUp("half@example.com")
    for (const endpoint of [
      "http://fcm.googleapis.com/x",
      "https://fcm.googleapis.com.evil.com/x",
      "https://evil.com/fcm.googleapis.com",
      "https://fcm.googleapis.com:8443/x",
      "https://me@fcm.googleapis.com/x",
      "https://localhost/x",
      "https://169.254.169.254/latest",
      "nonsense",
    ]) {
      expect(isPushAddress(endpoint)).toBe(false)
      await expect(ada.mutation(api.notifications.save, { ...device("x"), endpoint })).rejects.toThrow("don't work")
    }
    expect(isPushAddress("https://web.push.apple.com/abc")).toBe(true)
    expect(isPushAddress("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true)
    expect(isPushAddress("https://wns2-by3p.notify.windows.com/w/?token=abc")).toBe(true)
    await expect(ada.mutation(api.notifications.save, { ...device("x"), auth: "<b>" })).rejects.toThrow("don't work")
    for (const [person, message] of [[t, "Log in"], [half, "Finish your profile"]] as const) {
      await expect(person.query(api.notifications.publicKey)).rejects.toThrow(message)
      await expect(person.mutation(api.notifications.save, device("x"))).rejects.toThrow(message)
      await expect(person.mutation(api.notifications.remove, device("x"))).rejects.toThrow()
      await expect(person.mutation(api.notifications.test, { endpoint: "x" })).rejects.toThrow(message)
    }
  })
})

test("the team hears about the first photo in the queue", async () => {
  const team = await teamMember()
  await turnOn(team, "team")
  await sent()
  await newMember("ada@example.com")
  await newMember("ben@example.com")
  expect(await sent()).toEqual(["team: Bondii team | A new photo is waiting to be checked"])
})

test("nothing is offered or sent without the keys", async () => {
  const { ada, ben, roomId } = await pair()
  expect(await ben.query(api.notifications.publicKey)).toBe("public")
  await turnOn(ben, "ben")
  vi.stubEnv("VAPID_PRIVATE_KEY", "")
  expect(await ben.query(api.notifications.publicKey)).toBeNull()
  await ada.mutation(api.chats.send, { roomId, body: "Hi" })
  expect(await sent()).toEqual([])
})

test("the team hears about a question, and the person hears about the answer", async () => {
  const ada = await member("ada@example.com")
  const team = await teamMember()
  await turnOn(ada, "ada")
  await settle() // The new photos
  sendNotification.mockClear()
  await turnOn(team, "team")
  await ada.mutation(api.help.ask, { topic: "other", body: "Something private" })
  expect(await sent()).toEqual(["team: Bondii team | Someone needs help"])
  const [{ _id: id }] = await team.query(api.team.helpRequests)
  await team.mutation(api.team.answerHelp, { id, reply: "Also private" })
  expect(await sent()).toEqual(["ada: Bondii team | We answered your message"])
})
