import { expect, test } from "vitest"
import { isExplicit } from "./chat-rules"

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
  "😀🙏🏾",
  "",
])("lets through %s", (text) => expect(isExplicit(text)).toBe(false))
