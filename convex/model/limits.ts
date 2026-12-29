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
})

const TOO_MANY = {
  uploadPhoto: "You've added a lot of photos. Try again in a few minutes",
  sendMessage: "You're sending messages very quickly. Wait a few seconds",
  sendVoice: "You've sent a lot of voice notes. Try again in a few minutes",
  choosePerson: "That's a lot of people at once. Try again in a few minutes",
  joinCommunity: "You've joined or left a lot of communities. Try again in a few minutes",
  proposeOuting: "You've sent a lot of hangouts today. Try again tomorrow",
  buyPremium: "You've tried to pay a lot today. Try again tomorrow",
  sendGift: "You've sent a lot of gifts today. Try again tomorrow",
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
const codeKey = (email: string) => ({ key: email.trim().toLowerCase() })

/** How long until an address may try codes again. 0 means now. */
export async function waitForCodes(ctx: MutationCtx, kind: CodeKind, email: string) {
  const status = await limiter.check(ctx, `${kind}Code`, codeKey(email))
  return status.ok ? 0 : status.retryAfter
}

export async function countWrongCode(ctx: MutationCtx, kind: CodeKind, email: string) {
  await limiter.limit(ctx, `${kind}Code`, codeKey(email))
}
