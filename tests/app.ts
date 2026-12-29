/// <reference types="vite/client" />
import { registerCore, sessionIdentity } from "@convex-dev/auth/test"
import { registerEmail } from "@convex-dev/auth/components/email/test"
import { registerGoogleOauth } from "@convex-dev/auth/components/google/test"
import { registerPassword } from "@convex-dev/auth/components/password/test"
import { register as registerPresence } from "@convex-dev/presence/test"
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test"
import { convexTest } from "convex-test"
import { afterEach, beforeEach, vi } from "vitest"
import { getAuthUserId } from "@convex-dev/auth/server"
import { api } from "../convex/_generated/api"
import schema from "../convex/schema"

// Shared by the server tests. Each test starts with an empty app.

const modules = import.meta.glob(["../convex/**/*.ts", "!../convex/**/*.test.ts"])
export const FIRST_PAGE = { numItems: 20, cursor: null }
export const PASSWORD = "only-for-tests-7291"

export const answers = {
  fullName: "  Test Member ",
  birthDate: "1998-05-20",
  gender: "female",
  occupation: "Teacher",
  country: "Nigeria",
  region: "Lagos",
  interests: ["Cooking", "Cooking", "Chess"],
  lookingFor: ["companionship"],
}
function setup() {
  const t = convexTest(schema, modules)
  registerCore(t)
  registerEmail(t, "authEmail")
  registerPassword(t, "authPassword")
  registerGoogleOauth(t)
  registerPresence(t)
  registerRateLimiter(t)
  return t
}
// Sign-in counts attempts per internet address, so a test call needs one.
export const visitor = () => t.withRequestMetadata({ ip: "203.0.113.7" })
type App = ReturnType<typeof setup>
export let t: App

beforeEach(() => {
  // Timers are faked too, so scheduled work only runs when a test asks for it.
  vi.useFakeTimers({
    now: new Date("2027-01-10T09:00:00Z"),
    toFake: ["Date", "setTimeout", "clearTimeout"],
  })
  vi.stubEnv("LOCAL_DEV", "true")
  vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "not-set")
  vi.stubEnv("AUTH_GOOGLE_CLIENT_SECRET", "not-set")
  t = setup()
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

export async function codeFor(email: string) {
  return (await t.query(api.localEmails.latest, { to: email }))!
}

export async function startSignUp(email: string) {
  const result = await visitor().mutation(api.signUp.signUpWithEmailPassword, { email, password: PASSWORD })
  if (!result.success) throw new Error(result.userError.error)
  return result.browserSecret
}

export async function signUp(email: string) {
  const browserSecret = await startSignUp(email)
  const done = await visitor().mutation(api.signUp.completeSignUpWithEmailPassword, {
    emailCode: await codeFor(email),
    browserSecret,
  })
  if (done.status !== "complete") throw new Error(done.userError.error)
  return t.withIdentity(sessionIdentity(done.tokens))
}

export const addPhoto = (type = "image/jpeg") =>
  t.run(async (ctx) => {
    const id = await ctx.storage.store(new Blob(["photo"], { type }))
    // The test storage keeps the type only if it is set on the record.
    await ctx.db.patch(id as never, { contentType: type } as never)
    return id
  })

/** Someone signed in with a finished profile, whose photo is still waiting. */
export async function newMember(email: string, changes: Partial<typeof answers> = {}) {
  const person = await signUp(email)
  await person.mutation(api.profiles.complete, { ...answers, ...changes, photoIds: [await addPhoto()] })
  return person
}

export const idOf = async (person: Awaited<ReturnType<typeof signUp>>) =>
  (await person.run((ctx) => getAuthUserId(ctx)))!

/** Someone on the team, with their own photo approved. */
export async function teamMember(email = "team@example.com") {
  const person = await newMember(email, { fullName: "Tolu Team" })
  const userId = await idOf(person)
  await t.run((ctx) => ctx.db.insert("team", { userId }))
  await approveAll(person)
  return person
}

export async function approveAll(team: Awaited<ReturnType<typeof signUp>>) {
  for (const { storageId } of await team.query(api.team.photos)) {
    await team.mutation(api.team.approvePhoto, { storageId })
  }
}

/** Someone signed in with a finished profile and an approved photo. */
export async function member(email: string, changes: Partial<typeof answers> = {}) {
  const person = await newMember(email, changes)
  const userId = await idOf(person)
  await t.run(async (ctx) => {
    const profile = (await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique())!
    await ctx.db.patch(profile._id, { photoIds: profile.pendingPhotoIds!, pendingPhotoIds: [] })
    for (const storageId of profile.pendingPhotoIds!) {
      const photo = (await ctx.db
        .query("photoOwners")
        .withIndex("by_storage", (q) => q.eq("storageId", storageId))
        .unique())!
      await ctx.db.patch(photo._id, { status: "approved" })
    }
  })
  return person
}

/** Two members, and then two who like each other and can chat. */
export async function pair() {
  const ada = await member("ada@example.com", { fullName: "Ada Obi" })
  const ben = await member("ben@example.com", { fullName: "Ben Eze", gender: "male" })
  return { ada, ben, adaId: await idOf(ada), benId: await idOf(ben) }
}
export async function matched() {
  const people = await pair()
  await people.ada.mutation(api.people.choose, { userId: people.benId, choice: "like" })
  const roomId = await people.ben.mutation(api.people.choose, { userId: people.adaId, choice: "like" })
  return { ...people, roomId: roomId! }
}
