import { getAuthUserId } from "@convex-dev/auth/server"
import { register as registerResend } from "@convex-dev/resend/test"
import { describe, expect, test, vi } from "vitest"
import { api, components, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import * as auth from "./auth"
import { missingAnswers } from "../lib/profile-rules"
import {
  addPhoto, answers, codeFor, FIRST_PAGE, idOf, member, PASSWORD, signUp, startSignUp, t, visitor,
} from "../tests/app"

const outing = {
  title: "Picnic",
  description: "A picnic",
  category: "Picnic",
  startsAt: "2027-02-14T16:00:00+01:00",
  endsAt: "2027-02-14T20:00:00+01:00",
  area: "Yaba",
  region: "Lagos",
  meetingPoint: "Secret gate 4",
  priceKobo: 500_000,
  spotsTotal: 10,
}


describe("signing up", () => {
  const confirm = (browserSecret: string, emailCode: string) =>
    visitor().mutation(api.signUp.completeSignUpWithEmailPassword, { browserSecret, emailCode })
  const WRONG = { status: "error", userError: { error: "INCORRECT_CODE" } }
  const OVER = { status: "error", userError: { error: "INVALID_CHALLENGE" } }
  const notTheCode = (code: string) => (code === "000000" ? "000001" : "000000")

  test("needs the emailed code, in the browser that asked for it", async () => {
    const email = "ada@example.com"
    const browserSecret = await startSignUp(email)
    const code = await codeFor(email)
    expect(code).toMatch(/^\d{6}$/)

    const early = await visitor().mutation(api.auth.signInWithEmailPassword, { email, password: PASSWORD })
    expect(early.status).toBe("error")
    expect(await confirm("someone-else", code)).toEqual(OVER)
    expect(await confirm(browserSecret, notTheCode(code))).toEqual(WRONG)
    expect((await confirm(browserSecret, code)).status).toBe("complete")
  })

  test("the email holds the code, and never the long secret behind it", async () => {
    await startSignUp("ada@example.com")
    const [email] = await t.run((ctx) => ctx.db.query("localEmails").collect())
    const [row] = await t.run((ctx) => ctx.db.query("emailCodes").collect())
    expect(email.subject).toBe(`${row.code} is your Bondii code`)
    expect(email.text).toContain(row.code)
    expect(email.text).not.toContain(row.linkCode)
    expect(email.text).not.toContain("http")
  })

  test("asking again sends a new code, and only the new one works", async () => {
    const email = "ada@example.com"
    const first = await startSignUp(email)
    const oldCode = await codeFor(email)
    const second = await startSignUp(email)
    const newCode = await codeFor(email)
    if (oldCode !== newCode) expect(await confirm(second, oldCode)).toEqual(WRONG)
    expect((await confirm(second, newCode)).status).toBe("complete")
    expect((await confirm(first, oldCode)).status).toBe("error")
  })

  test("a code works once, then the password signs in", async () => {
    const email = "ada@example.com"
    const browserSecret = await startSignUp(email)
    const code = await codeFor(email)
    expect((await confirm(browserSecret, code)).status).toBe("complete")
    expect(await confirm(browserSecret, code)).toEqual(OVER)
    expect(await t.run((ctx) => ctx.db.query("emailCodes").collect())).toEqual([])

    const wrong = await visitor().mutation(api.auth.signInWithEmailPassword, { email, password: "not-it-at-all" })
    expect(wrong.status).toBe("error")
    const right = await visitor().mutation(api.auth.signInWithEmailPassword, { email, password: PASSWORD })
    expect(right.status).toBe("complete")
  })

  test("five wrong guesses end a code, even for the right one after", async () => {
    const email = "ada@example.com"
    const browserSecret = await startSignUp(email)
    const code = await codeFor(email)
    for (let i = 0; i < 4; i++) expect(await confirm(browserSecret, notTheCode(code))).toEqual(WRONG)
    expect(await confirm(browserSecret, notTheCode(code))).toEqual(OVER)
    expect(await confirm(browserSecret, code)).toEqual(OVER)
  })

  test("a stranger can't use up someone's guesses", async () => {
    const email = "ada@example.com"
    const browserSecret = await startSignUp(email)
    const code = await codeFor(email)
    for (let i = 0; i < 30; i++) await confirm("a-stranger", notTheCode(code))
    expect((await confirm(browserSecret, code)).status).toBe("complete")
  })

  test("20 wrong guesses in a day stop one address, however many codes were sent", async () => {
    const email = "ada@example.com"
    for (let round = 0; round < 4; round++) {
      const browserSecret = await startSignUp(email)
      const code = await codeFor(email)
      for (let i = 0; i < 5; i++) await confirm(browserSecret, notTheCode(code))
    }
    vi.setSystemTime(Date.now() + 61 * 60 * 1000) // Past the library's own limit on emails
    await expect(startSignUp("ADA@example.com")).rejects.toThrow("RATE_LIMITED")
    await startSignUp("bisi@example.com")
    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000)
    await signUp(email)
  })

  test("a code stops after 15 minutes, and is removed", async () => {
    const email = "ada@example.com"
    const browserSecret = await startSignUp(email)
    const code = await codeFor(email)
    vi.setSystemTime(Date.now() + 15 * 60 * 1000)
    expect(await confirm(browserSecret, code)).toEqual(OVER)
    const [row] = await t.run((ctx) => ctx.db.query("emailCodes").collect())
    await t.mutation(internal.emails.forgetCode, { id: row._id })
    expect(await t.run((ctx) => ctx.db.query("emailCodes").collect())).toEqual([])
  })

  test("one email, one account, and only its owner is told", async () => {
    await signUp("ada@example.com")
    const taken = await startSignUp("ADA@example.com")
    const [free, code] = [await startSignUp("bisi@example.com"), await codeFor("bisi@example.com")]
    expect(taken).toMatch(/^\S{20,}$/)
    for (let i = 0; i < 4; i++) {
      expect(await confirm(taken, notTheCode(code))).toEqual(WRONG)
      expect(await confirm(free, notTheCode(code))).toEqual(WRONG)
    }
    expect(await confirm(taken, notTheCode(code))).toEqual(OVER)
    expect(await confirm(free, notTheCode(code))).toEqual(OVER)

    const emails = await t.run((ctx) => ctx.db.query("localEmails").collect())
    expect(emails.filter(({ to }) => to === "ada@example.com")).toMatchObject([
      { subject: expect.stringContaining("is your Bondii code") },
      { subject: "You already have a Bondii account", text: expect.stringContaining("/login") },
    ])
    const { status } = await visitor().mutation(api.auth.signInWithEmailPassword, {
      email: "ada@example.com", password: PASSWORD,
    })
    expect(status).toBe("complete")
  })

  test("a weak password gets the same answer for every address", async () => {
    await signUp("ada@example.com")
    for (const password of ["short", "password1234", " spaces-around-7291 ", "x".repeat(101)]) {
      const answers = []
      for (const email of ["ada@example.com", "nobody@example.com"]) {
        answers.push(await visitor().mutation(api.signUp.signUpWithEmailPassword, { email, password }))
        vi.setSystemTime(Date.now() + 20 * 60 * 1000)
      }
      expect(answers[0]).toMatchObject({ success: false })
      expect(answers[0]).toEqual(answers[1])
    }
  })

  test("with real email on, the code goes to Resend and nothing is kept here", async () => {
    registerResend(t) // Nothing is sent, because timers never run in tests.
    vi.stubEnv("RESEND_API_KEY", "not-a-real-key")
    vi.stubEnv("SENDER_EMAIL", "hello@example.com")
    await startSignUp("ada@example.com")
    expect(await t.run((ctx) => ctx.db.query("localEmails").collect())).toEqual([])

    const emailId = await t.mutation(internal.emails.send, {
      options: { apiKey: "not-a-real-key", testMode: false, initialBackoffMs: 1000, retryAttempts: 3 },
      from: "Bondii <hello@example.com>",
      to: ["bisi@example.com"],
      subject: "Validate your email address",
      text: "Open this link: https://example.com/validate-email?code=long-secret_1",
    })
    const sent = await t.run((ctx) => ctx.runQuery(components.resend.lib.get, { emailId: emailId as never }))
    const row = await t.run((ctx) => ctx.db.query("emailCodes").order("desc").first())
    expect(row?.linkCode).toBe("long-secret_1")
    expect(sent).toMatchObject({ to: ["bisi@example.com"], subject: `${row?.code} is your Bondii code` })
    expect(sent?.text).not.toContain("long-secret_1")
  })

  test("kept emails can't be read, and none are kept, on a live site", async () => {
    await startSignUp("ada@example.com")
    vi.stubEnv("LOCAL_DEV", "")
    expect(await t.query(api.localEmails.latest, { to: "ada@example.com" })).toBeNull()
    await expect(startSignUp("bisi@example.com")).rejects.toThrow("Email is not set up")
  })
})

describe("nobody can find out who has an account", () => {
  const known = "ada@example.com"
  const unknown = "nobody@example.com"
  /** What someone sees who tries the same thing again and again. */
  const triesOf = async (attempt: () => Promise<object>, times = 7) => {
    const seen = []
    for (let i = 0; i < times; i++) {
      const { browserSecret, ...answer } = (await attempt()) as { browserSecret?: string }
      seen.push({ ...answer, hasSecret: browserSecret !== undefined })
    }
    return seen
  }

  test("by asking for codes until a limit", async () => {
    await signUp(known)
    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000)
    const ask = (email: string) => () =>
      visitor().mutation(api.passwordReset.startPasswordRecovery, { email })
    const [real, madeUp] = [await triesOf(ask(known)), await triesOf(ask(unknown))]
    const without = (tries: object[]) => JSON.stringify(tries).replaceAll(known, "x").replaceAll(unknown, "x")
    expect(without(real)).toBe(without(madeUp))
    expect(real.at(-1)).toMatchObject({ success: false, userError: { error: "RATE_LIMITED" } })
  })

  test("by joining until a limit", async () => {
    await signUp(known)
    vi.setSystemTime(Date.now() + 2 * 60 * 60 * 1000)
    const join = (email: string) => () =>
      visitor().mutation(api.signUp.signUpWithEmailPassword, { email, password: PASSWORD })
    const real = await triesOf(join(known))
    expect(real).toEqual(await triesOf(join(unknown)))
    expect(real.at(-1)).toMatchObject({ userError: { error: "RATE_LIMITED" } })
  })

  test("by logging in with a wrong password", async () => {
    await signUp(known)
    for (const password of ["not-it-at-all", "short", ""]) {
      const logIn = (email: string) => () =>
        visitor().mutation(api.auth.signInWithEmailPassword, { email, password })
      const real = await triesOf(logIn(known))
      expect(real).toEqual(await triesOf(logIn(unknown)))
      expect(real[0]).toMatchObject({ status: "error", userError: { error: "INVALID_CREDENTIALS" } })
      expect(real.at(-1)).toMatchObject({ userError: { error: "RATE_LIMITED" } })
      vi.setSystemTime(Date.now() + 60 * 60 * 1000)
    }
  })

  test("by calling the library's own functions", () => {
    const inside = [
      auth.signUpWithEmailPassword, auth.completeSignUpWithEmailPassword, auth.checkEmailPassword,
      auth.startPasswordRecovery, auth.completePasswordRecovery,
    ] as { isInternal?: boolean; isPublic?: boolean }[]
    for (const { isInternal, isPublic } of inside) {
      expect({ isInternal, isPublic }).toEqual({ isInternal: true, isPublic: undefined })
    }
    expect(auth).not.toHaveProperty("checkPasswordRecovery")
  })

  test("and one device can't go through a list of addresses", async () => {
    const ask = (i: number) =>
      visitor().mutation(api.passwordReset.startPasswordRecovery, { email: `person${i}@example.com` })
    for (let i = 0; i < 20; i++) expect(await ask(i)).toMatchObject({ success: true })
    expect(await ask(20)).toMatchObject({ success: false, userError: { error: "RATE_LIMITED" } })
  })
})

describe("resetting a password", () => {
  const email = "ada@example.com"
  const NEW_PASSWORD = "another-one-for-tests-5530"
  const WRONG = { status: "error", userError: { error: "INCORRECT_CODE" } }
  const RIGHT = { status: "error", userError: { error: "PASSWORD_TOO_SHORT", minimumLength: 10 } }
  const notTheCode = (code: string) => (code === "000000" ? "000001" : "000000")
  const start = async (to = email) => {
    const started = await visitor().mutation(api.passwordReset.startPasswordRecovery, { email: to })
    if (!started.success) throw new Error(started.userError.error)
    return started.browserSecret
  }
  const finish = (browserSecret: string, emailCode: string, newPassword = NEW_PASSWORD) =>
    visitor().mutation(api.passwordReset.completePasswordRecovery, { browserSecret, emailCode, newPassword })
  const logIn = async (password: string) =>
    (await visitor().mutation(api.auth.signInWithEmailPassword, { email, password })).status
  const codes = () => t.run((ctx) => ctx.db.query("emailCodes").collect())

  test("the code changes the password, once, and signs other devices out", async () => {
    const otherDevice = await member(email)
    const browserSecret = await start()
    const code = await codeFor(email)
    expect(code).toMatch(/^\d{6}$/)
    expect((await finish(browserSecret, code)).status).toBe("complete")
    expect(await logIn(PASSWORD)).toBe("error")
    expect(await logIn(NEW_PASSWORD)).toBe("complete")
    await expect(otherDevice.query(api.profiles.mine)).rejects.toThrow()
    expect(await codes()).toEqual([])
    expect(await finish(browserSecret, code, "a-third-one-for-tests-88")).toEqual(WRONG)
  })

  test("the email holds the code, and never the long secret behind it", async () => {
    await signUp(email)
    await start()
    const sent = (await t.run((ctx) => ctx.db.query("localEmails").order("desc").first()))!
    const [row] = await codes()
    expect(sent.subject).toBe(`${row.code} is your code to reset your Bondii password`)
    expect(sent.text).toContain("10 minutes")
    expect(sent.text).not.toContain(row.linkCode)
    expect(sent.text).not.toContain("http")
  })

  test("an empty password checks the code without using it up", async () => {
    await signUp(email)
    const browserSecret = await start()
    const code = await codeFor(email)
    expect(await finish(browserSecret, notTheCode(code), "")).toEqual(WRONG)
    expect(await finish(browserSecret, code, "")).toEqual(RIGHT)
    expect(await logIn(PASSWORD)).toBe("complete")
    expect((await finish(browserSecret, code)).status).toBe("complete")
  })

  test("only works in the browser that asked, whatever a stranger tries", async () => {
    await signUp(email)
    const browserSecret = await start()
    const code = await codeFor(email)
    for (let i = 0; i < 12; i++) expect(await finish("a-stranger", code)).toEqual(WRONG)
    expect((await finish(browserSecret, code)).status).toBe("complete")
  })

  test("five wrong guesses end a code, and checking counts as a guess", async () => {
    await signUp(email)
    const browserSecret = await start()
    const code = await codeFor(email)
    for (let i = 0; i < 5; i++) expect(await finish(browserSecret, notTheCode(code), "")).toEqual(WRONG)
    expect(await finish(browserSecret, code)).toEqual(WRONG)
    expect(await logIn(PASSWORD)).toBe("complete")
  })

  test("10 wrong guesses in a day stop one address, however many codes were sent", async () => {
    await signUp(email)
    const early = await start()
    const earlyCode = await codeFor(email)
    for (let round = 0; round < 2; round++) {
      const browserSecret = await start()
      const code = await codeFor(email)
      for (let i = 0; i < 5; i++) await finish(browserSecret, notTheCode(code))
    }
    expect(await finish(early, earlyCode)).toEqual(WRONG)
    await expect(start("ADA@example.com")).rejects.toThrow("RATE_LIMITED")
    expect(await logIn(PASSWORD)).toBe("complete")
    vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000)
    const browserSecret = await start()
    expect((await finish(browserSecret, await codeFor(email))).status).toBe("complete")
  })

  test("a code stops after 10 minutes", async () => {
    await signUp(email)
    const browserSecret = await start()
    const code = await codeFor(email)
    vi.setSystemTime(Date.now() + 10 * 60 * 1000 + 1000)
    expect(await finish(browserSecret, code)).toEqual(WRONG)
  })

  test("asking again sends a new code, and the newest one works", async () => {
    await signUp(email)
    await start()
    const oldCode = await codeFor(email)
    const second = await start()
    const newCode = await codeFor(email)
    if (oldCode !== newCode) expect(await finish(second, oldCode)).toEqual(WRONG)
    expect((await finish(second, newCode)).status).toBe("complete")
  })

  test("a changed password ends every other code for that address", async () => {
    await signUp(email)
    const phone = await start()
    const phoneCode = await codeFor(email)
    const laptop = await start()
    const laptopCode = await codeFor(email)
    expect(await finish(phone, phoneCode, "")).toEqual(RIGHT)
    expect((await finish(laptop, laptopCode)).status).toBe("complete")
    expect(await finish(phone, phoneCode, "a-third-one-for-tests-88")).toEqual(WRONG)
    expect(await logIn(NEW_PASSWORD)).toBe("complete")
  })

  test("an address without an account gets the same answers, and no email", async () => {
    const browserSecret = await start("nobody@example.com")
    expect(await codeFor("nobody@example.com")).toBeNull()
    expect(await finish(browserSecret, "123456", "")).toEqual(WRONG)
  })

  test("a sign-up code can't reset a password", async () => {
    const browserSecret = await startSignUp(email)
    const code = await codeFor(email)
    expect(await finish(browserSecret, code)).toEqual(WRONG)
  })

  test("the right code with a weak password keeps the code", async () => {
    await signUp(email)
    const browserSecret = await start()
    const code = await codeFor(email)
    expect(await finish(browserSecret, code, "password")).toMatchObject({ status: "error" })
    expect((await finish(browserSecret, code)).status).toBe("complete")
  })
})

describe("Google", () => {
  const joinWithGoogle = (profile: { email?: string; emailVerified?: boolean; hostedDomain?: string }) =>
    visitor().mutation(internal.users.createGoogleUser, {
      method: { name: "google", profile: { id: "google-1", emailVerified: true, ...profile } },
    })

  const joinByEmail = async (email: string) => (await signUp(email)).run((ctx) => getAuthUserId(ctx))

  test("a new person gets a new account", async () => {
    const userId = await joinByEmail("ada@gmail.com")
    expect(await joinWithGoogle({ email: "bisi@gmail.com" })).not.toBe(userId)
  })

  test("someone who already joined by email keeps their account", async () => {
    const userId = await joinByEmail("ada@gmail.com")
    expect(userId).toBeTruthy()
    expect(await joinWithGoogle({ email: "ADA@gmail.com" })).toBe(userId)
    const workId = await joinByEmail("ada@church.example")
    expect(await joinWithGoogle({ email: "ada@church.example", hostedDomain: "church.example" })).toBe(workId)
  })

  test("an address Google doesn't run can't open an existing account", async () => {
    await signUp("ada@example.com")
    await expect(joinWithGoogle({ email: "ada@example.com" })).rejects.toThrow("Log in with your password")
    await signUp("ada@gmail.com.example.com")
    await expect(joinWithGoogle({ email: "ada@gmail.com.example.com" })).rejects.toThrow("already an account")
  })

  test("a sign-up that was never confirmed can't catch a Google account", async () => {
    await startSignUp("ada@gmail.com")
    const googleId = await joinWithGoogle({ email: "ada@gmail.com" })
    const early = await visitor().mutation(api.auth.signInWithEmailPassword, { email: "ada@gmail.com", password: PASSWORD })
    expect(early.status).toBe("error")
    expect(googleId).toBeTruthy()
  })

  test("needs an email that Google has confirmed", async () => {
    await expect(joinWithGoogle({ email: "ada@gmail.com", emailVerified: false })).rejects.toThrow("Confirm your email")
    await expect(joinWithGoogle({})).rejects.toThrow("Confirm your email")
  })

  test("only returns people to our own website", async () => {
    await expect(
      t.mutation(api.auth.startSignInWithGoogle, { redirectTo: "https://evil.example/login" })
    ).rejects.toThrow(/redirectTo/)
  })

  test("a made-up code signs nobody in", async () => {
    const done = await visitor().mutation(api.auth.completeSignInWithGoogle, { code: "nope", state: "nope" })
    expect(done.status).toBe("error")
  })

  test("the button only shows once it is set up", async () => {
    expect(await t.query(api.users.signInOptions, {})).toEqual({ google: false })
    vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "123-test.apps.googleusercontent.com")
    expect(await t.query(api.users.signInOptions, {})).toEqual({ google: true })
  })
})

describe("profiles", () => {
  test("are cleaned up, saved once, and give back only a name and photo", async () => {
    const ada = await signUp("ada@example.com")
    expect(await ada.query(api.users.me)).toMatchObject({ name: null, photoUrl: null })

    const photoIds = [await addPhoto()]
    await ada.mutation(api.profiles.complete, { ...answers, photoIds })
    await ada.mutation(api.profiles.complete, { ...answers, fullName: "Second Tap", photoIds })

    const rows = await t.run((ctx) => ctx.db.query("profiles").collect())
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      fullName: "Test Member",
      interests: ["Cooking", "Chess"],
    })
    expect(Object.keys((await ada.query(api.users.me))!).sort()).toEqual(["isClosed", "isPhotoApproved", "isTeam", "name", "photoUrl", "userId"])
  })

  test.each([
    ["under 18", { birthDate: "2009-01-11" }, "at least 18"],
    ["a made-up date", { birthDate: "1998-02-31" }, "date of birth"],
    ["an unknown country", { country: "Atlantis" }, "Select your country"],
    ["a state that isn't in Nigeria", { region: "Texas" }, "Select your state"],
    ["an interest that isn't offered", { interests: ["<script>"] }, "Select from the interests"],
    ["a very long name", { fullName: "a".repeat(81) }, "80 characters"],
    ["an unknown gender", { gender: "x" }, "select a gender"],
    ["nothing they are looking for", { lookingFor: [] }, "Select what you are looking for"],
    ["something unknown they are looking for", { lookingFor: ["companionship", "x"] }, "Select what you are looking for"],
  ])("refuse %s", async (_case, change, message) => {
    const ada = await signUp("ada@example.com")
    const photoIds = [await addPhoto()]
    await expect(
      ada.mutation(api.profiles.complete, { ...answers, ...change, photoIds })
    ).rejects.toThrow(message)
    expect(await t.run((ctx) => ctx.db.query("profiles").collect())).toHaveLength(0)
  })

  test("need only what sign-up asks, and never keep a phone number", async () => {
    const ada = await signUp("ada@example.com")
    const { fullName, birthDate, gender, country, region, lookingFor } = answers
    await ada.mutation(api.profiles.complete, {
      fullName, birthDate, gender, country, region, lookingFor,
      phoneNumber: "0801 234 5678", // Still sent by pages opened before it was dropped
      photoIds: [await addPhoto()],
    })
    const row = await t.run((ctx) => ctx.db.query("profiles").first())
    expect(row).toMatchObject({ interests: [], fullName: "Test Member" })
    expect(row).not.toHaveProperty("phone")
    expect(row).not.toHaveProperty("occupation")
    const mine = await ada.query(api.profiles.mine)
    expect(missingAnswers(mine)).toEqual([
      "a little about you", "your interests", "what you do", "another photo",
    ])
    const seen = await ada.query(api.people.get, { id: await idOf(ada) })
    expect(seen).toMatchObject({
      occupation: null, interests: [], about: null, availability: [], hangoutIdeas: [], vibe: [],
    })
  })

  test("keep every answer about what someone is looking for, once", async () => {
    const ada = await signUp("ada@example.com")
    await ada.mutation(api.profiles.complete, {
      ...answers,
      lookingFor: ["companionship", "group_hangout", "companionship"],
      photoIds: [await addPhoto()],
    })
    const id = await idOf(ada)
    const both = { lookingFor: ["companionship", "group_hangout"] }
    expect(await ada.query(api.profiles.mine)).toMatchObject(both)
    expect(await ada.query(api.people.get, { id })).toMatchObject(both)
  })

  test("still take one word from an old page, and read it from an old profile", async () => {
    const ada = await signUp("ada@example.com")
    await ada.mutation(api.profiles.complete, {
      ...answers, lookingFor: "companionship", photoIds: [await addPhoto()],
    })
    const row = await t.run((ctx) => ctx.db.query("profiles").first())
    expect(row?.lookingFor).toEqual(["companionship"])
    await t.run((ctx) => ctx.db.patch(row!._id, { lookingFor: "serious_connection" }))
    const old = { lookingFor: ["serious_connection"] }
    expect(await ada.query(api.profiles.mine)).toMatchObject(old)
    expect(await ada.query(api.people.get, { id: await idOf(ada) })).toMatchObject(old)
  })

  test("accept someone on their 18th birthday", async () => {
    const ada = await signUp("ada@example.com")
    const photoIds = [await addPhoto()]
    await ada.mutation(api.profiles.complete, { ...answers, birthDate: "2009-01-10", photoIds })
    expect((await ada.query(api.users.me))?.name).toBe("Test Member")
  })

  test("refuse no photo, a file that isn't a photo, and someone else's photo", async () => {
    const ada = await signUp("ada@example.com")
    const save = (photoIds: Id<"_storage">[]) =>
      ada.mutation(api.profiles.complete, { ...answers, photoIds })
    await expect(save([])).rejects.toThrow("at least one photo")
    await expect(save([await addPhoto("text/html")])).rejects.toThrow("Choose a JPG")

    const bisi = await signUp("bisi@example.com")
    const hers = await addPhoto()
    await bisi.mutation(api.profiles.complete, { ...answers, photoIds: [hers] })
    await expect(save([hers])).rejects.toThrow("can't be used")
  })

  test("need a signed-in person", async () => {
    await expect(t.mutation(api.profiles.createUploadUrl)).rejects.toThrow("Log in")
    await expect(
      t.mutation(api.profiles.complete, { ...answers, photoIds: [await addPhoto()] })
    ).rejects.toThrow("Log in")
    expect(await t.query(api.users.me)).toBeNull()
  })
})

describe("outings", () => {
  test("are only for members who finished their profile", async () => {
    const id = await t.mutation(internal.outings.create, outing)
    await expect(t.query(api.outings.list, { paginationOpts: FIRST_PAGE })).rejects.toThrow("Log in")
    await expect(t.query(api.outings.get, { id })).rejects.toThrow("Log in")
    const halfway = await signUp("ada@example.com")
    await expect(halfway.query(api.outings.get, { id })).rejects.toThrow("Finish your profile")
  })

  test("come soonest first and never give away the meeting point", async () => {
    await t.mutation(internal.outings.create, outing)
    await t.mutation(internal.outings.create, {
      ...outing,
      title: "Sooner",
      startsAt: "2027-01-20T16:00:00+01:00",
      endsAt: "2027-01-20T18:00:00+01:00",
    })
    const ada = await member("ada@example.com")
    const { page } = await ada.query(api.outings.list, { paginationOpts: FIRST_PAGE })
    expect(page.map((item) => item.title)).toEqual(["Sooner", "Picnic"])
    expect(page[1].spotsLeft).toBe(10)
    const one = await ada.query(api.outings.get, { id: page[1]._id })
    expect(JSON.stringify([page, one])).not.toContain("Secret gate 4")
  })

  test("leave the list when they start, unless they were moved", async () => {
    const id = await t.mutation(internal.outings.create, outing)
    const ada = await member("ada@example.com")
    await t.mutation(internal.outings.close, { id }) // Too early
    expect(await ada.query(api.outings.get, { id })).not.toBeNull()
    vi.setSystemTime(new Date("2027-02-14T15:00:00Z"))
    await t.mutation(internal.outings.close, { id })
    await t.mutation(internal.outings.close, { id })
    expect(await ada.query(api.outings.get, { id })).toBeNull()
    expect((await ada.query(api.outings.list, { paginationOpts: FIRST_PAGE })).page).toEqual([])
  })

  test("a wrong link gives nothing instead of an error", async () => {
    const ada = await member("ada@example.com")
    expect(await ada.query(api.outings.get, { id: "999" })).toBeNull()
    const user = await t.run((ctx) => ctx.db.query("users").first())
    expect(await ada.query(api.outings.get, { id: user!._id })).toBeNull()
  })

  test.each([
    ["in the past", { startsAt: "2026-01-01T10:00:00+01:00" }, "in the future"],
    ["with no time zone", { startsAt: "2027-02-14T16:00:00" }, "time zone"],
    ["ending before it starts", { endsAt: "2027-02-14T15:00:00+01:00" }, "after startsAt"],
    ["with part of a kobo", { priceKobo: 10.5 }, "whole number"],
    ["with a price below zero", { priceKobo: -1 }, "whole number"],
    ["with no spaces", { spotsTotal: 0 }, "whole number"],
    ["with an empty title", { title: "  " }, "title is empty"],
    ["with a picture from another site", { imageUrl: "https://example.com/a.png" }, "unsplash"],
  ])("can't be added %s", async (_case, change, message) => {
    await expect(t.mutation(internal.outings.create, { ...outing, ...change })).rejects.toThrow(message)
  })

  test("samples are added once, and never on a live site", async () => {
    await t.mutation(internal.seed.sampleOutings)
    await t.mutation(internal.seed.sampleOutings)
    expect(await t.run((ctx) => ctx.db.query("outings").collect())).toHaveLength(4)
    vi.stubEnv("LOCAL_DEV", "")
    await expect(t.mutation(internal.seed.sampleOutings)).rejects.toThrow("local development only")
  })
})
