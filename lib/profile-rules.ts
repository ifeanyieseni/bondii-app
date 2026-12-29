import * as z from "zod"
import { COUNTRIES, STATES_BY_COUNTRY } from "./locations"
import { hasPhoneNumber } from "./phone-numbers"

// The sign-up form and the server both use these rules, so they can't disagree.

export const MINIMUM_AGE = 18
export const MAX_PHOTOS = 5

export const GENDERS = [
  { id: "male", label: "Male" },
  { id: "female", label: "Female" },
  { id: "other", label: "Prefer not to say" },
] as const

export const LOOKING_FOR = [
  { id: "companionship", label: "Companionship" },
  { id: "group_hangout", label: "Group Hangout" },
  { id: "serious_connection", label: "Serious Connection" },
  { id: "casual_dating", label: "Casual Dating" },
] as const

/** People could only choose one until December 2026, so an older answer is a single word. */
export const allOf = <Answer>(answer: Answer | Answer[]) => (Array.isArray(answer) ? answer : [answer])

export const INTERESTS = [
  "Architecture", "Books & Novel", "Gym & Fitness", "Animal",
  "People & Society", "Writing", "Cooking", "Singing", "Movie",
  "Gaming", "Dancing & singing", "Art", "Food & Drink", "Painting",
  "Football", "Photography", "Hiking", "Nature walks", "Meditation",
  "Journaling", "Swimming", "Home Decor", "Trivia", "Chess",
  "Podcasting", "Tech", "Sport", "Road Trips", "Yoga",
]

export const AVAILABILITY = [
  "Mornings", "Afternoons", "Evenings", "Weekdays", "Saturdays", "Sundays after church",
]

export const HANGOUT_IDEAS = [
  "Coffee nearby", "Movies", "Food crawl", "Casual walk", "Picnic", "Game night",
  "Church event", "Beach day", "Art or museum", "Volunteering", "Sports", "Bible study",
]

export const VIBES = [
  "Prefers public places", "Open to group hangouts", "Respectful conversations only",
  "Takes things slowly", "Likes to bring a friend", "No late nights",
]

export const MAX_ABOUT = 300

const fullNameRule = z
  .string()
  .trim()
  .min(2, "Enter your full name")
  .max(80, "Use 80 characters or fewer for your name")

const genderRule = z.enum(["male", "female", "other"], {
  message: "Please select a gender",
})

/** Dates as YYYY-MM-DD, which also puts them in order when compared as text. */
const birthDateRule = z.iso
  .date("Enter your date of birth")
  .refine((date) => date <= yearsAgo(MINIMUM_AGE), {
    message: `You must be at least ${MINIMUM_AGE} to join`,
  })
  .refine((date) => date > yearsAgo(120), { message: "Enter your date of birth" })

function yearsAgo(years: number) {
  const today = new Date().toISOString().slice(0, 10)
  return `${Number(today.slice(0, 4)) - years}${today.slice(4)}`
}

/** Any number of the choices on offer, each one once. */
const someOf = (choices: string[], message: string) =>
  z
    .array(z.string().refine((item) => choices.includes(item), message))
    .transform((items) => [...new Set(items)])

// Links and usernames. Everyone can read a profile, scammers included.
const CONTACT_DETAILS = /https?:|www\.|\w\.(com|net|org|ng|co)\b|@\w{2,}/i

/** For words other members read. */
export const withoutContactDetails = (rule: z.ZodString) =>
  rule.refine((text) => !CONTACT_DETAILS.test(text) && !hasPhoneNumber(text), {
    message: "Leave out phone numbers, links and usernames, because every member can read this",
  })

const editableAnswers = z.object({
  fullName: fullNameRule,
  gender: genderRule,
  occupation: withoutContactDetails(
    z.string().trim().max(80, "Use 80 characters or fewer for your occupation")
  )
    .optional()
    .transform((text) => text || undefined),
  country: z.string().refine((name) => COUNTRIES.includes(name), {
    message: "Select your country",
  }),
  region: z.string().trim().min(1, "Tell us your state or region").max(80, "That region is too long"),
  interests: someOf(INTERESTS, "Select from the interests shown"),
  lookingFor: z
    .array(
      z.enum(["companionship", "group_hangout", "serious_connection", "casual_dating"], {
        message: "Select what you are looking for",
      })
    )
    .min(1, "Select what you are looking for")
    .transform((items) => [...new Set(items)]),
})

const isRealRegion = ({ country, region }: { country: string; region: string }) =>
  STATES_BY_COUNTRY[country]?.includes(region) ?? true
const regionError = { message: "Select your state", path: ["region"] }

export const profileRules = editableAnswers
  .extend({ birthDate: birthDateRule })
  .refine(isRealRegion, regionError)
export type ProfileInput = z.input<typeof profileRules>
export type ProfileValues = z.output<typeof profileRules>

/** What can change after sign-up. The birthday can't, so nobody can change their age. */
export const profileEditRules = editableAnswers
  .extend({
    about: withoutContactDetails(
      z.string().trim().max(MAX_ABOUT, `Use ${MAX_ABOUT} characters or fewer`)
    )
      .optional()
      .transform((text) => text || undefined),
    availability: someOf(AVAILABILITY, "Select from the times shown").default([]),
    hangoutIdeas: someOf(HANGOUT_IDEAS, "Select from the ideas shown").default([]),
    vibe: someOf(VIBES, "Select from the choices shown").default([]),
  })
  .refine(isRealRegion, regionError)
export type ProfileEditInput = z.input<typeof profileEditRules>
export type ProfileEditValues = z.output<typeof profileEditRules>

/** What sign-up leaves for later, most useful first. Empty once it is all there. */
export function missingAnswers(profile: {
  about?: string
  occupation?: string
  interests: string[]
  photos: unknown[]
}) {
  return [
    !profile.about && "a little about you",
    profile.interests.length === 0 && "your interests",
    !profile.occupation && "what you do",
    profile.photos.length < 2 && "another photo",
  ].filter((item) => item !== false)
}
