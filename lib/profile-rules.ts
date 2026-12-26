import * as z from "zod"
import { COUNTRIES, STATES_BY_COUNTRY } from "./locations"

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

export const INTERESTS = [
  "Architecture", "Books & Novel", "Gym & Fitness", "Animal",
  "People & Society", "Writing", "Cooking", "Singing", "Movie",
  "Gaming", "Dancing & singing", "Art", "Food & Drink", "Painting",
  "Football", "Photography", "Hiking", "Nature walks", "Meditation",
  "Journaling", "Swimming", "Home Decor", "Trivia", "Chess",
  "Podcasting", "Tech", "Sport", "Road Trips", "Yoga",
]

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

const editableAnswers = z.object({
  fullName: fullNameRule,
  gender: genderRule,
  occupation: z
    .string()
    .trim()
    .max(80, "Use 80 characters or fewer for your occupation")
    .optional()
    .transform((text) => text || undefined),
  country: z.string().refine((name) => COUNTRIES.includes(name), {
    message: "Select your country",
  }),
  region: z.string().trim().min(1, "Tell us your state or region").max(80, "That region is too long"),
  interests: z
    .array(z.string().refine((item) => INTERESTS.includes(item), "Select from the interests shown"))
    .transform((items) => [...new Set(items)]),
  lookingFor: z.enum(["companionship", "group_hangout", "serious_connection", "casual_dating"], {
    message: "Select what you are looking for",
  }),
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
export const profileEditRules = editableAnswers.refine(isRealRegion, regionError)
export type ProfileEditInput = z.input<typeof profileEditRules>
export type ProfileEditValues = z.output<typeof profileEditRules>

/** What sign-up leaves for later, in words for a sentence. Empty once it is all there. */
export function missingAnswers(profile: { occupation?: string; interests: string[]; photos: unknown[] }) {
  return [
    profile.interests.length === 0 && "your interests",
    !profile.occupation && "what you do",
    profile.photos.length < 2 && "another photo",
  ].filter((item) => item !== false)
}
