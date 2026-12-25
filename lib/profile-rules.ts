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

export const fullNameRule = z
  .string()
  .trim()
  .min(2, "Enter your full name")
  .max(80, "Use 80 characters or fewer for your name")

export const occupationRule = z
  .string()
  .trim()
  .min(2, "Occupation is required")
  .max(80, "Use 80 characters or fewer for your occupation")

export const phoneNumberRule = z
  .string()
  .refine((value) => /^\d{7,12}$/.test(value.replace(/[\s()-]/g, "")), {
    message: "Enter a valid phone number using digits only",
  })

export const genderRule = z.enum(["male", "female", "other"], {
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

export const profileRules = z
  .object({
    fullName: fullNameRule,
    birthDate: birthDateRule,
    gender: genderRule,
    phoneNumber: phoneNumberRule,
    occupation: occupationRule,
    country: z.string().refine((name) => COUNTRIES.some((item) => item.name === name), {
      message: "Select your country",
    }),
    region: z.string().trim().min(1, "Enter your state or region").max(80, "That region is too long"),
    interests: z
      .array(z.string().refine((item) => INTERESTS.includes(item), "Select from the interests shown"))
      .min(1, "Select at least one interest")
      .transform((items) => [...new Set(items)]),
    lookingFor: z.enum(["companionship", "group_hangout", "serious_connection", "casual_dating"], {
      message: "Select what you are looking for",
    }),
  })
  .refine(({ country, region }) => STATES_BY_COUNTRY[country]?.includes(region) ?? true, {
    message: "Select your state",
    path: ["region"],
  })

/** "+234" and "0801 234 5678" become "+2348012345678". */
export function toPhoneNumber(dialCode: string, phoneNumber: string) {
  return dialCode + phoneNumber.replace(/\D/g, "").replace(/^0/, "")
}
