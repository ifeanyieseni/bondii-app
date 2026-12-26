import { DAY, HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter"
import { components } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { fail } from "./access"

const limiter = new RateLimiter(components.rateLimiter, {
  uploadPhoto: { kind: "token bucket", rate: 30, period: HOUR },
  sendMessage: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 20 },
  choosePerson: { kind: "token bucket", rate: 100, period: HOUR },
  joinCommunity: { kind: "token bucket", rate: 30, period: HOUR },
  report: { kind: "token bucket", rate: 20, period: DAY },
  editProfile: { kind: "token bucket", rate: 20, period: HOUR },
  saveDevice: { kind: "token bucket", rate: 30, period: HOUR },
  testDevice: { kind: "token bucket", rate: 10, period: HOUR },
  playGame: { kind: "token bucket", rate: 100, period: HOUR },
})

const TOO_MANY = {
  uploadPhoto: "You've added a lot of photos. Try again in a few minutes",
  sendMessage: "You're sending messages very quickly. Wait a few seconds",
  choosePerson: "That's a lot of people at once. Try again in a few minutes",
  joinCommunity: "You've joined or left a lot of communities. Try again in a few minutes",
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
