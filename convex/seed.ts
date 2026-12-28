import { v } from "convex/values"
import { internal } from "./_generated/api"
import { internalMutation } from "./_generated/server"
import { isLocalDev } from "./model/environment"

const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000
const photo = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&q=80&w=800`

// Made up for testing. No venue has agreed to any of these.
const SAMPLES = [
  {
    title: "Sample: Picnic by the water",
    description:
      "Bring a mat and something to share. We open with a short prayer, play a few games and get to know each other.",
    category: "Picnic",
    daysAway: 9,
    startHour: 14,
    hours: 4,
    area: "Victoria Island",
    region: "Lagos",
    priceKobo: 750_000,
    spotsTotal: 24,
    imageUrl: photo("photo-1529156069898-49953e39b3ac"),
  },
  {
    title: "Sample: Movie night",
    description: "A family-friendly film together, then small chops and conversation after.",
    category: "Movies",
    daysAway: 16,
    startHour: 17,
    hours: 4,
    area: "Gbagada",
    region: "Lagos",
    priceKobo: 500_000,
    spotsTotal: 16,
    imageUrl: photo("photo-1485846234645-a62644f84728"),
  },
  {
    title: "Sample: Praise and board games",
    description: "An easy evening of worship songs and board games. Come alone or with a friend.",
    category: "Games",
    daysAway: 23,
    startHour: 16,
    hours: 3,
    area: "Yaba",
    region: "Lagos",
    priceKobo: 0,
    spotsTotal: 30,
  },
  {
    title: "Sample: Food crawl",
    description: "Three stops, one table at each. The price covers a small plate at every stop.",
    category: "Food",
    daysAway: 30,
    startHour: 13,
    hours: 4,
    area: "Lekki Phase 1",
    region: "Lagos",
    priceKobo: 1_200_000,
    spotsTotal: 12,
    imageUrl: photo("photo-1504674900247-0877df9cc836"),
  },
]

/** Fills an empty list with sample outings, on a developer's machine only. */
export const sampleOutings = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    if (!isLocalDev()) throw new Error("Sample outings are for local development only")
    if ((await ctx.db.query("outings").first()) !== null) return "There are outings already"
    const today = Math.floor(Date.now() / DAY) * DAY
    for (const { daysAway, startHour, hours, ...outing } of SAMPLES) {
      const startsAt = today + daysAway * DAY + (startHour - 1) * HOUR // Lagos is UTC+1
      await ctx.runMutation(internal.outings.create, {
        ...outing,
        meetingPoint: "Sample meeting point",
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(startsAt + hours * HOUR).toISOString(),
      })
    }
    return `Added ${SAMPLES.length} sample outings`
  },
})
