import { DAY, HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter"
import { components } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { fail } from "./access"
import type { CodeKind } from "./emailCodes"

const limiter = new RateLimiter(components.rateLimiter, {
  uploadPhoto: { kind: "token bucket", rate: 30, period: HOUR },
  sendMessage: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 20 },
  sendVoice: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  choosePerson: { kind: "token bucket", rate: 100, period: HOUR },
  joinCommunity: { kind: "token bucket", rate: 30, period: HOUR },
  proposeOuting: { kind: "token bucket", rate: 10, period: DAY },
  buyPremium: { kind: "token bucket", rate: 10, period: DAY },
  buyTicket: { kind: "token bucket", rate: 10, period: DAY },
  sendGift: { kind: "token bucket", rate: 5, period: DAY },
  joinOuting: { kind: "token bucket", rate: 20, period: HOUR },
  report: { kind: "token bucket", rate: 20, period: DAY },
  askHelp: { kind: "token bucket", rate: 6, period: DAY },
  pauseAccount: { kind: "token bucket", rate: 20, period: HOUR },
  editProfile: { kind: "token bucket", rate: 20, period: HOUR },
  saveDevice: { kind: "token bucket", rate: 30, period: HOUR },
  testDevice: { kind: "token bucket", rate: 10, period: HOUR },
  playGame: { kind: "token bucket", rate: 100, period: HOUR },
  signUpCode: { kind: "token bucket", rate: 20, period: DAY },
  resetCode: { kind: "token bucket", rate: 10, period: DAY }, // Stricter: these open accounts in use
  // The library has these same three, but counts some tries only when there is an account.
  // Ours count every try and are asked first, so nobody can tell from a limit.
  codesToAddress: { kind: "token bucket", rate: 5, period: HOUR },
  codesFromDevice: { kind: "token bucket", rate: 20, period: HOUR },
  logIn: { kind: "token bucket", rate: 1, period: MINUTE, capacity: 5 },
})

const TOO_MANY = {
  uploadPhoto: "You've added a lot of photos. Try again in a few minutes",
  sendMessage: "You're sending messages very quickly. Wait a few seconds",
  sendVoice: "You've sent a lot of voice notes. Try again in a few minutes",
  choosePerson: "That's a lot of people at once. Try again in a few minutes",
  joinCommunity: "You've joined or left a lot of communities. Try again in a few minutes",
  proposeOuting: "You've sent a lot of hangouts today. Try again tomorrow",
  buyPremium: "You've tried to pay a lot today. Try again tomorrow",
  buyTicket: "You've tried to pay a lot today. Try again tomorrow",
  sendGift: "You've tried to send a lot of gifts today. Try again tomorrow",
  joinOuting: "You've joined or left a lot of hangouts. Try again in a few minutes",
  askHelp: "You've sent us a lot of messages today. Try again tomorrow",
  pauseAccount: "You've paused and come back a lot. Try again in a few minutes",
  editProfile: "You've changed your profile a lot. Try again in a few minutes",
  saveDevice: "You've turned notifications on a lot. Try again in a few minutes",
  testDevice: "You've sent a lot of tests. Try again in a few minutes",
  playGame: "You've answered a lot of questions. Try again in a few minutes",
  report: "You've sent a lot of reports today. Block the person, and try again tomorrow",
}

/** Stops one person from doing something too often. */
export async function limitTo(ctx: MutationCtx, name: keyof typeof TOO_MANY, userId: Id<"users">) {
  const { ok } = await limiter.limit(ctx, name, { key: userId })
  if (!ok) fail(TOO_MANY[name])
}

// Each code allows 5 guesses, but anyone can ask for more codes. This caps the wrong guesses
// for one address across all of them, so a 6-digit code can't be found by trying.
const codeKey = (email: string) => ({ key: email.trim().toLowerCase().normalize("NFC") })

/** How long until an address may try codes again. 0 means now. */
export async function waitForCodes(ctx: MutationCtx, kind: CodeKind, email: string) {
  const status = await limiter.check(ctx, `${kind}Code`, codeKey(email))
  return status.ok ? 0 : status.retryAfter
}

/** As exact as the screen shows it. Anything finer could hint at what an address did before. */
const wholeMinutes = (ms: number) => Math.ceil(Math.round(ms) / MINUTE) * MINUTE

/**
 * How long until this address may be sent another code. 0 means now, and counts it. It has to
 * count before anyone looks the address up.
 */
export async function waitToSend(ctx: MutationCtx, kind: CodeKind, email: string) {
  const { ip } = await ctx.meta.getRequestMetadata()
  const address = codeKey(email)
  const device = ip === null ? null : { key: ip }
  const waits = [
    await waitForCodes(ctx, kind, email),
    (await limiter.check(ctx, "codesToAddress", address)).retryAfter ?? 0,
    device ? ((await limiter.check(ctx, "codesFromDevice", device)).retryAfter ?? 0) : 0,
  ]
  const longest = Math.max(...waits)
  if (longest > 0) return wholeMinutes(longest)
  await limiter.limit(ctx, "codesToAddress", address)
  if (device) await limiter.limit(ctx, "codesFromDevice", device)
  return 0
}

/** How long until someone may try to log in to an address again. 0 means now, and counts it. */
export async function waitToLogIn(ctx: MutationCtx, email: string) {
  const status = await limiter.limit(ctx, "logIn", codeKey(email))
  return status.ok ? 0 : wholeMinutes(status.retryAfter)
}

export async function countWrongCode(ctx: MutationCtx, kind: CodeKind, email: string) {
  await limiter.limit(ctx, `${kind}Code`, codeKey(email))
}
