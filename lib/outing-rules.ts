import * as z from "zod"
import { STATES_BY_COUNTRY } from "./locations"
import { withoutContactDetails } from "./profile-rules"
import { MAX_PRICE, MIN_PRICE } from "./ticket-rules"

// The hangout form and the server both use these rules, so they can't disagree.

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

const picture = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=80&w=800`

/** What a hangout can be, with the picture its card shows. */
/** The picture for a hangout that has none of its own. */
export const stockPicture = (category: string) =>
  ACTIVITIES.find(({ name }) => name === category)?.picture

export const ACTIVITIES = [
  { name: "Coffee", picture: picture("1495474472287-4d71bcdd2085") },
  { name: "Movies", picture: picture("1485846234645-a62644f84728") },
  { name: "Food", picture: picture("1504674900247-0877df9cc836") },
  { name: "Walk", picture: picture("1511632765486-a01980e01a18") },
  { name: "Games", picture: picture("1610890716171-6b1bb98ffd09") },
  { name: "Picnic", picture: picture("1529156069898-49953e39b3ac") },
  { name: "Beach day", picture: picture("1507525428034-b723cf961d3e") },
  { name: "Art or museum", picture: picture("1518998053901-5348d3961a04") },
  { name: "Church event", picture: picture("1438232992991-995b7058bbb3") },
  { name: "Bible study", picture: picture("1504052434569-70ad5836ab65") },
  { name: "Volunteering", picture: picture("1559027615-cd4628902d4a") },
  { name: "Sports", picture: picture("1461896836934-ffe607ba8211") },
  { name: "Something else", picture: picture("1529156069898-49953e39b3ac") },
]

export const STATES = STATES_BY_COUNTRY.Nigeria
export const GROUP_SIZES = [3, 4, 5, 6, 7, 8, 10, 12, 15, 20]
export const LENGTHS = [1, 2, 3, 4, 5, 6] // In hours

const FIRST_START = 6
const LATEST_END = 23
/** Every half hour from 6 am, leaving time to finish by 11 pm. */
export const START_TIMES = Array.from({ length: (LATEST_END - FIRST_START - 1) * 2 + 1 }, (_, step) => {
  const hour = String(FIRST_START + Math.floor(step / 2)).padStart(2, "0")
  return `${hour}:${step % 2 ? "30" : "00"}`
})

export const MAX_TITLE = 60
export const MAX_PLAN = 500
export const MAX_ACTIVE = 3
/** Leaves the team time to check it, and people time to join. */
export const MIN_NOTICE = DAY
export const MAX_AHEAD = 90 * DAY

/** Hangouts are in Nigeria, which is always one hour ahead of UTC. */
export const lagosTime = (date: string, time: string) => Date.parse(`${date}T${time}:00+01:00`)

const text = (empty: string, max: number) =>
  withoutContactDetails(z.string().trim().min(1, empty).max(max, `Use ${max} characters or fewer`))

const PRICE_PROBLEM = `Choose a price from ₦${MIN_PRICE} to ₦${MAX_PRICE.toLocaleString("en-NG")}, without kobo`

export const outingRules = z
  .object({
    category: z.string().refine((name) => ACTIVITIES.some((activity) => activity.name === name), {
      message: "Choose an activity",
    }),
    title: text("Give your hangout a name", MAX_TITLE),
    description: text("Tell people the plan", MAX_PLAN),
    date: z.iso.date("Choose a date"),
    time: z.string().refine((time) => START_TIMES.includes(time), { message: "Choose a start time" }),
    hours: z.number("Choose how long it lasts").refine((hours) => LENGTHS.includes(hours), { message: "Choose how long it lasts" }),
    region: z.string().refine((name) => STATES.includes(name), { message: "Choose the state" }),
    area: text("Tell people the area", 60),
    meetingPoint: text("Tell people where to meet", 200),
    groupSize: z.number("Choose how many people").refine((size) => GROUP_SIZES.includes(size), {
      message: "Choose how many people",
    }),
    // Only the team's form asks for it. A hangout from a member is free.
    priceNaira: z
      .int(PRICE_PROBLEM)
      .min(MIN_PRICE, PRICE_PROBLEM)
      .max(MAX_PRICE, PRICE_PROBLEM)
      .optional(),
  })
  .refine(({ time, hours }) => endHour(time, hours) <= LATEST_END, {
    message: "Finish by 11 pm. Start earlier or make it shorter",
    path: ["hours"],
  })
  // Written as "not too soon", because without a start time there is nothing to compare yet.
  .refine(({ date, time }) => !(lagosTime(date, time) < Date.now() + MIN_NOTICE), {
    message: "Choose a time at least 24 hours from now, so we can check it first",
    path: ["date"],
  })
  .refine(({ date, time }) => !(lagosTime(date, time) > Date.now() + MAX_AHEAD), {
    message: "Choose a date in the next 3 months",
    path: ["date"],
  })
/** For the team, who are the only ones who can charge. */
export const paidOutingRules = outingRules.refine(({ priceNaira }) => priceNaira !== undefined, {
  message: "Set the price",
  path: ["priceNaira"],
})
export type OutingInput = z.input<typeof outingRules>
export type OutingValues = z.output<typeof outingRules>

const endHour = (time: string, hours: number) =>
  Number(time.slice(0, 2)) + Number(time.slice(3)) / 60 + hours

export const formatStart = (time: string) => {
  const hour = Number(time.slice(0, 2))
  return `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? "AM" : "PM"}`
}

/** The form's answers for a hangout that is being changed. */
export function toOutingInput(outing: {
  category: string
  title: string
  description: string
  startsAt: number
  endsAt: number
  region: string
  area: string
  meetingPoint: string | null
  spotsTotal: number
}): OutingInput {
  const [date, time] = new Date(outing.startsAt + HOUR).toISOString().split("T")
  const { category, title, description, region, area } = outing
  return {
    category, title, description, region, area,
    date,
    time: time.slice(0, 5),
    hours: (outing.endsAt - outing.startsAt) / HOUR,
    meetingPoint: outing.meetingPoint ?? "",
    groupSize: outing.spotsTotal,
  }
}

/** Why the team turned a hangout down. The host sees the message. */
export const OUTING_REASONS = [
  {
    id: "unclear",
    label: "Needs more detail",
    message: "Say more about the plan or the place, so people know what to expect",
  },
  {
    id: "not_public",
    label: "Not a public place",
    message: "Choose a busy public place, not a home, hotel room or quiet spot",
  },
  {
    id: "money",
    label: "Asks for money",
    message: "Hangouts from members are free to join, so leave out any fee, ticket or collection",
  },
  {
    id: "picture",
    label: "Picture isn't right",
    message: "Choose another picture that fits the plan, with no phone numbers or links on it",
  },
  {
    id: "unsuitable",
    label: "Doesn't suit Bondii",
    message: "It didn't follow our community guidelines",
  },
] as const

export const LATE_NOTE = "The start time came before we could check it. Choose a new date"
