import { expect, test } from "vitest"
import { hasPhoneNumber, isOnlyDigits } from "./phone-numbers"

test.each([
  "08031234567",
  "my number is 0803 123 4567, text me",
  "+234 803 123 4567",
  "+234 (0)803-123-4567",
  "2348031234567",
  "0 8 0 3 1 2 3 4 5 6 7",
  "0803/123/4567",
  "0803, 123, 4567",
  "0803:12:34:567",
  "0️⃣8️⃣0️⃣3️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣",
  "０８０３１２３４５６７",
  "o8o3 123 4567",
  "zero eight zero three one two three four five six seven",
  "zeroeightzerothree 1234567",
  "oh eight oh three 1234567",
  "+44 7700 900123",
  "+1 (555) 123-4567",
  "0803😀123😀4567",
  "Send it to GTBank 0123456789",
  "Chat me on wa.me/2348031234567",
  "https://chat.whatsapp.com/AbC",
  "t.me/somebody",
])("finds one in %s", (text) => expect(hasPhoneNumber(text)).toBe(true))

test.each([
  "The picnic is at 10:45 on 13/04/2027",
  "08/01/2027 10:45",
  "2027-01-08 10:45 to 12:30",
  "Meet at 4pm, it costs ₦10,000 or ₦15,000",
  "₦1,250,000",
  "John 3:16, 1 John 4:7-8 and Psalm 119:105-112",
  "Psalm 23, 24, 27, 91, 121",
  "I was born in 1998 and moved here in 2019",
  "One of us should bring two chairs, three cups and four plates",
  "No one told me about the phone",
  "12 Admiralty Way, Lekki Phase 1, 105102",
  "My order was 4482913",
  "Oh one more thing",
  "I'm 27, 5 foot 8",
  "😀🙏🏾",
  "",
])("lets through %s", (text) => expect(hasPhoneNumber(text)).toBe(false))

test("knows one part of a number from a sentence", () => {
  expect(["0803", "123-4567", "zero eight", "4️⃣5️⃣"].map(isOnlyDigits)).toEqual([true, true, true, true])
  expect(["at 4", "hello", "🙏🏾", "..."].map(isOnlyDigits)).toEqual([false, false, false, false])
})
