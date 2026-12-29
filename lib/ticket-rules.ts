// What people are told about their money, and what the server does with it.

const HOUR = 60 * 60 * 1000

export const MIN_PRICE = 500 // In naira
export const MAX_PRICE = 100_000

/** Give a ticket back before this and the money comes back. After it, the place is paid for. */
export const refundUntil = (startsAt: number) => startsAt - 24 * HOUR

/** How long after a paid hangout the team can still call it off and give everyone their money back. */
export const cancelUntil = (endsAt: number) => endsAt + 7 * 24 * HOUR

/** Pretend cards for trying out a payment. Nothing is charged. */
export const TEST_CARDS = [
  { id: "works", label: "A test card that works" },
  { id: "declined", label: "A test card the bank turns down" },
] as const
export type TestCard = (typeof TEST_CARDS)[number]["id"]

/** A payment that didn't go through. An answer and not an error, so that every try counts. */
export type NotPaid =
  | "declined"
  | "refunds_ended" // The page still promised a refund
export type PaymentResult = "paid" | NotPaid
