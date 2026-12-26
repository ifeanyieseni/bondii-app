import { expect, test } from "vitest"
import { isExplicit, isSuggestive } from "./chat-rules"

test.each([
  "send me nudes",
  "SEND NUDES!!",
  "s3nd nud3s",
  "n u d e s please",
  "nuuuudes",
  "núdes",
  "n.u.d.e.s",
  "I'm so horny",
  "let's have sex",
  "I want to have sex with you",
])("stops %s", (text) => expect(isExplicit(text)).toBe(true))

test.each([
  "Please pray for me, I want to stop watching porn",
  "The Bible says sex is for marriage",
  "The picnic is at 10:45 on 13/04",
  "I cooked jollof with cocktail sausages",
  "Hancock and Dickson are coming",
  "a b c d e",
  "Nude shoes would match your dress",
  "I live in Essex",
  "I don't want to have sex before marriage",
  "I'm not here for a one night stand",
  "Let's hook up the speakers",
  "Only fans of good music should come",
  "I need to strip the paint. Sleep well!",
  "My body aches, call me later",
  "I grow 🍆 and tomatoes",
  "😀🙏🏾",
  "",
])("lets through %s", (text) => {
  expect(isExplicit(text)).toBe(false)
  expect(isSuggestive(text)).toBe(false)
})

// Refused, but the account stays open.
test.each([
  "wanna have sex?",
  "s.e.x tonight",
  "send me a naughty pic",
  "check my 0nlyfans",
  "I want to sleep with you",
  "netflix and chill at mine",
  "w a n n a smash",
  "I wan knack you",
  "video call naked",
  "make love to me",
  "I am having konji",
  "🍆🍑",
])("holds back %s", (text) => {
  expect(isExplicit(text)).toBe(false)
  expect(isSuggestive(text)).toBe(true)
})
