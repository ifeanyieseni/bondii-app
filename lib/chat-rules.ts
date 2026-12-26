export const MAX_MESSAGE_LENGTH = 2000

export const REPORT_REASONS = [
  { id: "sexual", label: "Sexual content" },
  { id: "scam", label: "Asking for money or a scam" },
  { id: "harassment", label: "Threats, insults or pressure" },
  { id: "fake", label: "Pretending to be someone else" },
  { id: "underage", label: "Under 18" },
  { id: "other", label: "Something else" },
] as const

export type ReportReason = (typeof REPORT_REASONS)[number]["id"]

export const MAX_REPORT_DETAILS = 500

// Only phrases with no innocent use here. A word like "sex" or "porn" is left out
// on purpose: people ask for prayer and advice about both. Reports cover the rest.
const EXPLICIT = [
  "nudes",
  "nude (pic|pics|photo|photos|picture|pictures|video|videos)",
  "(naked|sexy) (pic|pics|photo|photos|picture|pictures|video|videos)",
  "horny",
  "sexting",
  "sext me",
  "sex chat",
  "phone sex",
  "blow ?jobs?",
  "hand ?jobs?",
  "dick pics?",
  "(my|your|ur) (dick|cock|pussy|boobs|tits)",
  "pussy",
  "fuck me",
  "(want|wanna|love|like) to fuck",
  "(wanna|gonna) fuck",
  "(have|having) sex (with|wit) (me|you|u)",
  "(lets|let us) have sex",
]

// Suggestive, or explicit but possibly innocent. These are stopped before anyone sees them, and
// nobody loses an account. "One night stand" is left out: people say they don't want one.
const SUGGESTIVE = [
  "sex (tonight|now|with (me|you|u))",
  "(wanna|can we|we should) have sex",
  "naughty (pic|pics|photo|photos|picture|pictures|video|videos)",
  "onlyfans",
  "my only fans",
  "sleep with (me|you|u)",
  "netflix (and|n) chill",
  "(wanna|want to) (smash|shag)",
  "knack (me|you|u)",
  "call (me )?naked",
  "naked (video )?call",
  "strip for (me|you|u)",
  "make love (to|with) (me|you|u)",
  "show me (your|ur) body",
  "olosho",
  "konji",
  "kpansh",
]
const toPattern = (phrases: string[]) => new RegExp(`\\b(${phrases.join("|")})\\b`)
const EXPLICIT_PATTERN = toPattern(EXPLICIT)
const SUGGESTIVE_PATTERN = toPattern(SUGGESTIVE)
const SUGGESTIVE_EMOJI = /🍆[^]*(🍑|💦)|(🍑|💦)[^]*🍆/u

const LOOKALIKES: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i",
}

/** Explicit without a doubt. Sending it closes the account. */
export const isExplicit = (text: string) => contains(text, EXPLICIT_PATTERN)

/** Not for Bondii, but no reason to close an account. It can't be sent or put on a profile. */
export const isSuggestive = (text: string) =>
  SUGGESTIVE_EMOJI.test(text) || contains(text, SUGGESTIVE_PATTERN)

/** Also sees through common ways of disguising the spelling. */
function contains(text: string, pattern: RegExp) {
  const plain = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u200b-\u200f\ufeff'’]/g, "")
    .toLowerCase()
  const swapped = plain.replace(/[013457@$!]/g, (character) => LOOKALIKES[character])
  return [plain, swapped].some((version) => {
    const words = version.replace(/[^a-z]+/g, " ")
    // "n u d e s" is spelled out one letter at a time.
    const joined = words.replace(/\b(?:[a-z] ){2,}[a-z]\b/g, (run) => run.replaceAll(" ", ""))
    return [words, joined].some(
      (candidate) =>
        pattern.test(candidate) ||
        // "nuuudes": three or more of a letter becomes one.
        pattern.test(candidate.replace(/([a-z])\1{2,}/g, "$1"))
    )
  })
}
