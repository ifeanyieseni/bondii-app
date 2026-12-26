/** The question game two people play in their own chat. The server and the screens share these rules. */

export const LEVELS = [
  { name: "Light", xp: 10, opensAt: 0 },
  { name: "Real", xp: 20, opensAt: 50 },
  { name: "Deep", xp: 30, opensAt: 150 },
] as const

export const MAX_ANSWER_LENGTH = 500
/** How many answers can wait for the other person, so that you play together. */
export const MOST_AHEAD = 3

interface Question {
  id: string // Saved with each answer, so never change or reuse one
  level: 0 | 1 | 2
  text: string
  options?: readonly string[]
  hint?: string
}

const HABITS_ONLY = "Talk about habits. Never share amounts or account details."

export const QUESTIONS: readonly Question[] = [
  { id: "saturday", level: 0, text: "What's your perfect Saturday?", options: ["Out with friends", "Quiet at home"] },
  { id: "morning", level: 0, text: "When are you at your best?", options: ["Early morning", "Late at night"] },
  { id: "food", level: 0, text: "You can only keep one. Which is it?", options: ["Jollof rice", "Pounded yam"] },
  { id: "trip", level: 0, text: "Where would you rather go?", options: ["The beach", "The mountains"] },
  { id: "talk", level: 0, text: "How do you like to keep in touch?", options: ["Calls", "Texts"] },
  { id: "plans", level: 0, text: "How do you like your days?", options: ["Planned", "See how it goes"] },
  { id: "song", level: 0, text: "Which song do you never get tired of?" },
  {
    id: "lie",
    level: 0,
    text: "Two truths and a lie: write three things about you.",
    hint: "Don't say which one is the lie. Guess each other's in the chat.",
  },
  { id: "laugh", level: 0, text: "What always makes you laugh?" },
  { id: "childhood", level: 0, text: "What did you love most as a child?" },

  { id: "faith", level: 1, text: "What does your faith look like on a normal Tuesday?" },
  { id: "anger", level: 1, text: "How do you act when you're angry, and what helps?" },
  { id: "sorry", level: 1, text: "How do you say sorry, and how do you like someone to say it to you?" },
  { id: "loved", level: 1, text: "What makes you feel loved?" },
  { id: "home", level: 1, text: "What did your family teach you about love, good or bad?" },
  { id: "support", level: 1, text: "Who do you turn to when life gets hard?" },
  { id: "church", level: 1, text: "How big a part should church play in a couple's week?" },
  { id: "time", level: 1, text: "How much time together feels right to you, and how much time alone?" },
  { id: "work", level: 1, text: "If your work and your relationship pulled in different directions, what would you do?" },
  { id: "growth", level: 1, text: "What are you working on in yourself right now?" },

  { id: "marriage", level: 2, text: "What do you want marriage to look like, and when?" },
  { id: "children", level: 2, text: "Do you want children? What if they didn't come easily?" },
  {
    id: "money",
    level: 2,
    text: "Do you save or spend, and who should handle money at home?",
    hint: HABITS_ONLY,
  },
  {
    id: "debt",
    level: 2,
    text: "How do you feel about borrowing money, or lending it to family?",
    hint: HABITS_ONLY,
  },
  {
    id: "genotype",
    level: 2,
    text: "Would genotype or a health condition change your plans with someone?",
    hint: "Share only what you're comfortable with.",
  },
  { id: "parents", level: 2, text: "How much say should parents and in-laws have in a marriage?" },
  { id: "tribe", level: 2, text: "Would your family accept someone from another tribe or country? What if they didn't?" },
  { id: "past", level: 2, text: "What did your last relationship teach you?" },
  { id: "boundaries", level: 2, text: "Which boundaries matter to you before marriage, and what helps you keep them?" },
  { id: "never", level: 2, text: "What could you never accept in a marriage?" },
]

export const findQuestion = (id: string) => QUESTIONS.find((question) => question.id === id)

export type AnswerStatus = "answered" | "notReady" | "none"
export interface GameCard {
  id: string
  mine: AnswerStatus
  theirs: AnswerStatus
}

/** Shared by the pair, and earned only when both have answered. */
export const xpOf = (cards: GameCard[]) =>
  cards
    .filter(({ mine, theirs }) => mine === "answered" && theirs === "answered")
    .reduce((total, { id }) => total + LEVELS[findQuestion(id)!.level].xp, 0)

export const highestLevel = (xp: number) => LEVELS.findLastIndex(({ opensAt }) => xp >= opensAt)

export const isYourTurn = ({ mine, theirs }: GameCard) => mine !== "answered" && theirs === "answered"

/** True when enough of your answers already wait for the other person. */
export const isAhead = (cards: GameCard[]) =>
  cards.filter(({ mine, theirs }) => mine === "answered" && theirs === "none").length >= MOST_AHEAD

const isOpenTo = (cards: GameCard[]) => {
  const highest = highestLevel(xpOf(cards))
  const mustWait = isAhead(cards)
  return (card: GameCard) =>
    findQuestion(card.id)!.level <= highest &&
    card.mine !== "answered" &&
    !(mustWait && card.theirs === "none")
}

/**
 * The card to show next, or undefined when there is none for now. One the other
 * person is waiting on comes first, then the deepest open level.
 */
export function nextCard(cards: GameCard[], setAside: string[], level?: number) {
  const levelOf = ({ id }: GameCard) => findQuestion(id)!.level
  return cards
    .filter(isOpenTo(cards))
    .filter((card) => !setAside.includes(card.id) && (level === undefined || levelOf(card) === level))
    .sort(
      (a, b) =>
        Number(isYourTurn(b)) - Number(isYourTurn(a)) ||
        Number(a.mine === "notReady") - Number(b.mine === "notReady") ||
        levelOf(b) - levelOf(a)
    )[0]
}
