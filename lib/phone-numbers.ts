// Finds phone numbers in what people write, so strangers don't swap them too early.

export const DAYS_BEFORE_NUMBERS = 7

const DIGIT_WORDS: Record<string, string> = {
  zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4",
  five: "5", six: "6", seven: "7", eight: "8", nine: "9",
}
const DIGIT_WORD = new RegExp(Object.keys(DIGIT_WORDS).join("|"), "g")
const ONLY_DIGIT_WORDS = new RegExp(`\\b(${DIGIT_WORD.source})+\\b`, "g") // Also "zeroeightzero"

const DATE_OR_TIME =
  /(?<![\d/:-])(\d{1,2}\/\d{1,2}\/(\d{4}|\d{2})|\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2})(?![\d/:-])/g

const PHONE_NUMBERS = [
  /(\d[\s().\-_*]*){10,}/, // A bank account number has 10 digits, so it is caught too
  /(?<!\d)(234|0)[^\p{L}\d]*[789][^\p{L}\d]*[01]([^\p{L}\d]*\d){8}/u, // Nigerian, whatever is between the digits
  /\+[\s(]*(\d[^\p{L}\d]*){8,}/u, // Any country
  /\b(wa\.me|t\.me|(chat|api)\.whatsapp\.com|telegram\.me)\b/,
]

/** The same words with every digit written as a plain one. */
const withPlainDigits = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u200b-\u200f\u20e3\ufe0f\ufeff]/g, "") // Marks, hidden spaces and keycap emoji
    .toLowerCase()
    .replace(ONLY_DIGIT_WORDS, (words) => words.replace(DIGIT_WORD, (word) => DIGIT_WORDS[word]))
    .replace(/(?<=\d)o|o(?=\d)/g, "0") // "o8o3"
    .replace(/(?<=\d)[il]|[il](?=\d)/g, "1")

/** Also sees through numbers that are spelled out or spaced out. */
export function hasPhoneNumber(text: string) {
  const plain = withPlainDigits(text).replace(DATE_OR_TIME, " x ")
  return PHONE_NUMBERS.some((pattern) => pattern.test(plain))
}

/** Digits with no words around them, which may be one part of a number. */
export function isOnlyDigits(text: string) {
  const plain = withPlainDigits(text)
  return /\d/.test(plain) && !/\p{L}/u.test(plain)
}
