import { AVAILABILITY, INTERESTS, LOOKING_FOR } from "./profile-rules"

// What Premium costs and gives. The pages and the server both read it from here.

/** Paid once. Nothing renews by itself. */
export const PLANS = [
  { id: "month", label: "30 days", days: 30, priceKobo: 200_000 },
  { id: "quarter", label: "90 days", days: 90, priceKobo: 500_000 },
] as const
export type Plan = (typeof PLANS)[number]
export type PlanId = Plan["id"]

export const DISCOUNT = 10 // Percent off paid hangouts

export const memberPrice = (priceKobo: number) => Math.round((priceKobo * (100 - DISCOUNT)) / 100)

/** The extra filters. Casual dating is left out, because Bondii isn't a place to go looking for it. */
export const PREMIUM_FILTERS = [
  {
    id: "lookingFor",
    label: "Looking for",
    options: LOOKING_FOR.filter(({ id }) => id !== "casual_dating"),
  },
  { id: "interest", label: "Interest", options: INTERESTS.map((name) => ({ id: name, label: name })) },
  { id: "free", label: "Free on", options: AVAILABILITY.map((name) => ({ id: name, label: name })) },
] as const satisfies { id: string; label: string; options: readonly { id: string; label: string }[] }[]
