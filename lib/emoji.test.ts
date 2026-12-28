import { expect, test } from "vitest"
import { isExplicit, isSuggestive } from "./chat-rules"
import { EMOJI_GROUPS } from "./emoji"

test("the emoji we offer are all different, and none gets anyone in trouble", () => {
  const all = EMOJI_GROUPS.flatMap(({ items }) => items.map(([emoji]) => emoji))
  expect(new Set(all).size).toBe(all.length)
  expect(isExplicit(all.join(""))).toBe(false)
  expect(isSuggestive(all.join(""))).toBe(false)
  expect(all.join("")).not.toMatch(/🍆|🍑|💦|👅|🍒/u)
})
