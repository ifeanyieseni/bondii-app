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
const EXPLICIT_PATTERN = new RegExp(`\\b(${EXPLICIT.join("|")})\\b`)

const LOOKALIKES: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i",
}

/** Catches explicit messages, including common ways of disguising the spelling. */
export function isExplicit(text: string) {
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
        EXPLICIT_PATTERN.test(candidate) ||
        // "nuuudes": three or more of a letter becomes one.
        EXPLICIT_PATTERN.test(candidate.replace(/([a-z])\1{2,}/g, "$1"))
    )
  })
}
