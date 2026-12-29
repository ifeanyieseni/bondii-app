import { describe, expect, test, vi } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import {
  addPhoto, answers, approveAll, codeFor, FIRST_PAGE, idOf, member, newMember, PASSWORD, signUp, startSignUp, t,
  teamMember, visitor,
} from "../tests/app"

const { birthDate, ...edits } = answers
const explore = async (person: Awaited<ReturnType<typeof member>>) =>
  (await person.query(api.people.list, { paginationOpts: FIRST_PAGE })).page.map((item) => item.name)
const count = (table: "profiles" | "photoOwners" | "choices" | "blocks" | "rooms" | "roomMembers" | "messages" | "users") =>
  t.run(async (ctx) => (await ctx.db.query(table).collect()).length)
const files = () => t.run(async (ctx) => (await ctx.db.system.query("_storage").collect()).length)

describe("the team page", () => {
  test("refuses everyone who isn't on the team", async () => {
    const ada = await member("ada@example.com")
    const userId = await idOf(await member("ben@example.com"))
    const storageId = (await t.run((ctx) => ctx.db.query("photoOwners").first()))!.storageId
    const reportId = await t.run((ctx) =>
      ctx.db.insert("reports", { reporterId: null, reportedId: userId, reason: "other", details: "", status: "open" })
    )
    const helpId = await t.run((ctx) =>
      ctx.db.insert("helpRequests", { userId, topic: "other", body: "Hi", status: "open", isUnread: false })
    )
    const former = await teamMember()
    const formerId = await idOf(former)
    await t.run(async (ctx) => {
      const profile = (await ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", formerId)).unique())!
      await ctx.db.patch(profile._id, { closed: { at: 1, reason: "x" } })
    })
    for (const [person, message] of [
      [t, "Log in"],
      [await signUp("half@example.com"), "Finish your profile"],
      [ada, "Only the Bondii team"],
      [former, "account is closed"],
    ] as const) {
      for (const attempt of [
        () => person.query(api.team.waiting),
        () => person.query(api.team.photos),
        () => person.query(api.team.reports),
        () => person.query(api.team.closedAccounts),
        () => person.query(api.team.helpRequests),
        () => person.mutation(api.team.answerHelp, { id: helpId, reply: "Hi" }),
        () => person.mutation(api.team.approvePhoto, { storageId }),
        () => person.mutation(api.team.rejectPhoto, { storageId, reason: "unclear" }),
        () => person.mutation(api.team.resolveReport, { reportId }),
        () => person.mutation(api.team.removeReportedMessage, { reportId }),
        () => person.mutation(api.team.closeAccount, { userId, reason: "other" }),
        () => person.mutation(api.team.reopenAccount, { userId }),
      ]) {
        await expect(attempt()).rejects.toThrow(message)
      }
    }
    expect((await ada.query(api.users.me))?.isTeam).toBe(false)
  })

  test("someone joins and leaves the team by email", async () => {
    const ada = await member("ada@example.com")
    const run = (fn: typeof internal.team.add | typeof internal.team.remove, email: string): Promise<string> =>
      visitor().mutation(fn as typeof internal.team.add, { email })
    expect(await run(internal.team.add, "nobody@example.com")).toContain("Nobody")
    expect(await run(internal.team.add, "ADA@example.com")).toBe("Added to the team")
    expect(await run(internal.team.add, "ada@example.com")).toContain("already")
    expect((await ada.query(api.users.me))?.isTeam).toBe(true)
    expect(await ada.query(api.team.waiting)).toEqual({ photos: 0, hangouts: 0, reports: 0, help: 0 })
    expect(await run(internal.team.remove, "ada@example.com")).toBe("Removed from the team")
    await expect(ada.query(api.team.waiting)).rejects.toThrow("Only the Bondii team")
  })

  test("closing an account finishes its report, and is logged", async () => {
    const team = await teamMember()
    const teamId = await idOf(team)
    const ada = await member("ada@example.com")
    const ben = await newMember("ben@example.com")
    const benId = await idOf(ben)
    await ada.mutation(api.safety.report, { userId: benId, reason: "fake", details: "" })
    const [report] = await team.query(api.team.reports)
    expect(report).toMatchObject({ reason: "Pretending to be someone else", person: { isClosed: false } })
    expect(report.person?.photoUrls).toHaveLength(1)

    await expect(team.mutation(api.team.closeAccount, { userId: teamId, reason: "fake" })).rejects.toThrow("your own")
    await team.mutation(api.team.closeAccount, { userId: benId, reason: "fake", reportId: report._id })
    await expect(ben.query(api.profiles.mine)).rejects.toThrow("account is closed")
    expect(await team.query(api.team.waiting)).toEqual({ photos: 0, hangouts: 0, reports: 0, help: 0 })
    expect(await team.query(api.team.closedAccounts)).toMatchObject([{ userId: benId }])

    await team.mutation(api.team.reopenAccount, { userId: benId })
    expect(await team.query(api.team.photos)).toMatchObject([{ userId: benId }]) // Back in the queue
    expect(await team.query(api.team.closedAccounts)).toEqual([])
    const log = await t.run((ctx) => ctx.db.query("teamLog").collect())
    expect(log.slice(-2)).toMatchObject([
      { teamUserId: teamId, aboutId: benId, action: "Closed the account: Pretending to be someone else" },
      { teamUserId: teamId, aboutId: benId, action: "Reopened the account" },
    ])
  })
})

describe("photos", () => {
  test("stay hidden from members until the team approves them", async () => {
    const team = await teamMember()
    const ada = await member("ada@example.com", { fullName: "Ada Obi" })
    const ben = await newMember("ben@example.com", { fullName: "Ben Eze" })
    const benId = await idOf(ben)
    const roomId = await t.mutation(internal.communities.create, { name: "Picnics", description: "x", topic: "y" })
    for (const person of [ada, ben]) await person.mutation(api.communities.join, { roomId })
    await ben.mutation(api.chats.send, { roomId, body: "Hi" })

    expect(await explore(ada)).not.toContain("Ben")
    expect(await ada.query(api.people.get, { id: benId })).toMatchObject({ photoUrl: null, photoUrls: [] })
    const seen = await ada.query(api.chats.messages, { roomId, paginationOpts: FIRST_PAGE })
    expect(seen.page[0].author.photoUrl).toBeNull()
    const members = await ada.query(api.communities.members, { roomId, paginationOpts: FIRST_PAGE })
    expect(members.page.find((item) => item.userId === benId)?.photoUrl).toBeNull()
    const his = await ben.query(api.users.me) // He sees his own
    expect(his?.photoUrl).not.toBeNull()
    expect(his?.isPhotoApproved).toBe(false)

    await approveAll(team)
    expect((await ben.query(api.users.me))?.isPhotoApproved).toBe(true)
    expect(await explore(ada)).toContain("Ben")
    expect((await ada.query(api.people.get, { id: benId }))?.photoUrls).toHaveLength(1)
  })

  test("a rejected one is deleted and its owner is told why", async () => {
    const team = await teamMember()
    const ben = await newMember("ben@example.com")
    const before = await files()
    const [{ storageId }] = await team.query(api.team.photos)
    await team.mutation(api.team.rejectPhoto, { storageId, reason: "unclear" })
    await team.mutation(api.team.rejectPhoto, { storageId, reason: "child" }) // A second click changes nothing
    await team.mutation(api.team.approvePhoto, { storageId })
    expect(await files()).toBe(before - 1)
    expect(await ben.query(api.profiles.mine)).toMatchObject({
      photos: [],
      photoNote: "We couldn't see your face clearly",
    })
    await ben.mutation(api.profiles.addPhoto, { storageId: await addPhoto() })
    expect(await ben.query(api.profiles.mine)).toMatchObject({ photos: [{ isApproved: false }], photoNote: null })
  })

  test("can be added, ordered and removed, but only by their owner", async () => {
    const ada = await member("ada@example.com")
    const ben = await member("ben@example.com")
    const [first] = (await ada.query(api.profiles.mine)).photos
    const second = await addPhoto()
    await expect(ada.mutation(api.profiles.removePhoto, { storageId: first.id })).rejects.toThrow("at least one")
    await ada.mutation(api.profiles.addPhoto, { storageId: second })
    await expect(ada.mutation(api.profiles.makeMainPhoto, { storageId: second })).rejects.toThrow("approved")
    await expect(ben.mutation(api.profiles.addPhoto, { storageId: second })).rejects.toThrow("can't be used")
    await ben.mutation(api.profiles.removePhoto, { storageId: second })
    await expect(ben.mutation(api.profiles.makeMainPhoto, { storageId: first.id })).rejects.toThrow("approved")

    await approveAll(await teamMember())
    await ada.mutation(api.profiles.makeMainPhoto, { storageId: second })
    expect((await ada.query(api.profiles.mine)).photos.map(({ id }) => id)).toEqual([second, first.id])
    const before = await files()
    await ada.mutation(api.profiles.removePhoto, { storageId: first.id })
    expect(await files()).toBe(before - 1)

    for (let i = 0; i < 4; i++) await ada.mutation(api.profiles.addPhoto, { storageId: await addPhoto() })
    await expect(ada.mutation(api.profiles.addPhoto, { storageId: await addPhoto() })).rejects.toThrow("up to 5")
    await expect(
      ben.mutation(api.profiles.addPhoto, { storageId: await addPhoto("text/html") })
    ).rejects.toThrow("Choose a JPG")
  })
})

describe("editing a profile", () => {
  test("saves the answers, and fills the form in again", async () => {
    const ada = await member("ada@example.com")
    expect(await ada.query(api.profiles.mine)).toMatchObject({ occupation: "Teacher", birthDate })
    await ada.mutation(api.profiles.update, { ...edits, fullName: "Ada New", country: "Ghana", region: "Accra" })
    expect(await ada.query(api.profiles.mine)).toMatchObject({ fullName: "Ada New", country: "Ghana", birthDate })
  })

  test("shows other members the new details, and clears them again", async () => {
    const ada = await member("ada@example.com")
    const ben = await member("ben@example.com")
    const details = {
      about: "Calm and curious.Me and my guitar, since 2024-2025.",
      availability: ["Evenings", "Evenings", "Saturdays"],
      hangoutIdeas: ["Picnic"],
      vibe: ["Prefers public places"],
    }
    const seen = async () => await ben.query(api.people.get, { id: await idOf(ada) })
    await ada.mutation(api.profiles.update, { ...edits, ...details })
    const saved = { ...details, availability: ["Evenings", "Saturdays"] }
    expect(await seen()).toMatchObject(saved)
    expect(await ada.query(api.profiles.mine)).toMatchObject(saved)
    await ada.mutation(api.profiles.update, { ...edits, about: "  " })
    expect(await seen()).toMatchObject({ about: null, availability: [], hangoutIdeas: [], vibe: [] })
  })

  test("removes an old phone number, and an occupation that was cleared", async () => {
    const ada = await member("ada@example.com")
    const userId = await idOf(ada)
    const saved = () =>
      t.run((ctx) => ctx.db.query("profiles").withIndex("by_user", (q) => q.eq("userId", userId)).unique())
    const { _id } = (await saved())!
    await t.run((ctx) => ctx.db.patch("profiles", _id, { phone: "+2348012345678" }))
    await ada.mutation(api.profiles.update, { ...edits, occupation: " ", phoneNumber: "0801 234 5678" })
    expect(await saved()).not.toHaveProperty("phone")
    expect(await saved()).not.toHaveProperty("occupation")
  })

  test.each([
    ["a state from another country", { region: "Accra" }, "Select your state"],
    ["explicit words", { occupation: "Selling nudes" }, "community guidelines"],
    ["explicit words about yourself", { about: "Ask me for nudes" }, "community guidelines"],
    ["a phone number about yourself", { about: "Call 0801 234-5678 9" }, "Leave out phone numbers"],
    ["a link about yourself", { about: "Find me on instagram.com/ada" }, "Leave out phone numbers"],
    ["a username about yourself", { about: "IG @ada_writes" }, "Leave out phone numbers"],
    ["too many words about yourself", { about: "a".repeat(301) }, "300 characters"],
    ["a time that isn't offered", { availability: ["Midnight"] }, "times shown"],
  ])("refuses %s", async (_case, change, message) => {
    const ada = await member("ada@example.com")
    await expect(ada.mutation(api.profiles.update, { ...edits, ...change })).rejects.toThrow(message)
  })

  test("never takes a new birthday, and needs a signed-in member", async () => {
    const ada = await member("ada@example.com")
    const attempt = { ...edits, birthDate: "1980-01-01" } as typeof edits
    await expect(ada.mutation(api.profiles.update, attempt)).rejects.toThrow()
    await expect(t.mutation(api.profiles.update, edits)).rejects.toThrow("Log in")
    await expect(t.query(api.profiles.mine)).rejects.toThrow("Log in")
    const storageId = "x" as Id<"_storage">
    await expect(t.mutation(api.profiles.addPhoto, { storageId })).rejects.toThrow()
  })
})

describe("deleting an account", () => {
  test("needs the right password", async () => {
    const ada = await member("ada@example.com")
    expect(await ada.query(api.accounts.confirmsWithPassword)).toBe(true)
    await expect(t.mutation(api.accounts.remove, { confirmation: PASSWORD })).rejects.toThrow("Log in")
    for (let i = 0; i < 5; i++) {
      expect(await ada.mutation(api.accounts.remove, { confirmation: "not-the-password" })).toBe("wrong")
    }
    expect(await ada.mutation(api.accounts.remove, { confirmation: PASSWORD })).toBe("too_many")
    expect(await count("profiles")).toBe(1)
  })

  test("someone with no password types a word instead", async () => {
    const ada = await member("ada@example.com")
    const userId = await idOf(ada)
    const { components } = await import("./_generated/api")
    await t.run((ctx) => ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, { userId }))
    expect(await ada.query(api.accounts.confirmsWithPassword)).toBe(false)
    expect(await ada.mutation(api.accounts.remove, { confirmation: "yes" })).toBe("wrong")
    expect(await ada.mutation(api.accounts.remove, { confirmation: "delete " })).toBe("deleted")
  })

  test("removes everything of theirs, and nothing of anyone else's", async () => {
    const ada = await member("ada@example.com")
    const ben = await member("ben@example.com")
    const chi = await member("chi@example.com")
    const [adaId, benId, chiId] = [await idOf(ada), await idOf(ben), await idOf(chi)]
    await ada.mutation(api.people.choose, { userId: benId, choice: "like" })
    const direct = (await ben.mutation(api.people.choose, { userId: adaId, choice: "like" }))!
    await ada.mutation(api.chats.send, { roomId: direct, body: "Hi Ben" })
    await ben.mutation(api.chats.send, { roomId: direct, body: "Hi Ada" })
    await chi.mutation(api.safety.block, { userId: adaId })
    await ada.mutation(api.safety.block, { userId: chiId })
    const roomId = await t.mutation(internal.communities.create, { name: "Picnics", description: "x", topic: "y" })
    for (const person of [ada, ben]) await person.mutation(api.communities.join, { roomId })
    await ben.mutation(api.chats.send, { roomId, body: "From Ben" })
    // More than one batch
    await t.run(async (ctx) => {
      for (let i = 0; i < 230; i++) await ctx.db.insert("messages", { roomId, userId: adaId, body: `${i}` })
    })
    vi.setSystemTime(new Date("2027-01-10T09:05:00Z"))
    await ada.mutation(api.chats.send, { roomId, body: "Last" })

    expect(await ada.mutation(api.accounts.remove, { confirmation: PASSWORD })).toBe("deleted")
    await expect(ada.query(api.chats.list)).rejects.toThrow("Log in")
    expect(await ben.query(api.people.get, { id: adaId })).toBeNull()
    await t.finishAllScheduledFunctions(vi.runAllTimers)

    expect(await count("users")).toBe(2)
    expect(await count("profiles")).toBe(2)
    expect(await count("photoOwners")).toBe(2)
    expect(await files()).toBe(2)
    expect(await count("choices")).toBe(0)
    expect(await count("blocks")).toBe(0)
    expect(await count("roomMembers")).toBe(1)
    expect(await count("rooms")).toBe(1)
    expect(await count("messages")).toBe(1)
    expect(await ben.query(api.communities.get, { id: roomId })).toMatchObject({ memberCount: 1 })
    expect(await ben.query(api.chats.list)).toMatchObject([{ preview: null }])

    const email = "ada@example.com"
    const login = await visitor().mutation(api.auth.signInWithEmailPassword, { email, password: PASSWORD })
    expect(login.status).toBe("error")
    await signUp(email) // The email is free again
  })

  test("a closed account can't be deleted to get its email back", async () => {
    const team = await teamMember()
    const ben = await member("ben@example.com")
    await team.mutation(api.team.closeAccount, { userId: await idOf(ben), reason: "sexual" })
    await expect(ben.mutation(api.accounts.remove, { confirmation: PASSWORD })).rejects.toThrow("account is closed")
    await startSignUp("ben@example.com")
    expect(await codeFor("ben@example.com")).toBeNull() // The email says there is an account already
  })
})
