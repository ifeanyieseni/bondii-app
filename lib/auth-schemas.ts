import { subYears } from "date-fns"
import * as z from "zod"
import {
  fullNameRule,
  genderRule,
  MINIMUM_AGE,
  occupationRule,
  phoneNumberRule,
} from "./profile-rules"

/** The most recent birth date that still makes someone old enough to join. */
export function latestAllowedBirthDate() {
  return subYears(new Date(), MINIMUM_AGE)
}

const email = z.string().trim().email("Enter a valid email address")

const newPassword = {
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string().min(1, "Confirm your password"),
}
const passwordsMatch = (data: { password: string; confirmPassword: string }) =>
  data.password === data.confirmPassword
const passwordsMatchError = { message: "Passwords don't match", path: ["confirmPassword"] }

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
})

export const accountSchema = z
  .object({ email, ...newPassword })
  .refine(passwordsMatch, passwordsMatchError)

export const forgotPasswordSchema = z.object({ email })

export const newPasswordSchema = z.object(newPassword).refine(passwordsMatch, passwordsMatchError)

export const profileSchema = z.object({
  photo: z.string().optional(),
  fullName: fullNameRule,
  dob: z
    .date({ message: "Date of birth is required" })
    .refine((date) => date <= latestAllowedBirthDate(), {
      message: `You must be at least ${MINIMUM_AGE} to join`,
    }),
  // Starts empty in the form, which the rule turns into its own message.
  gender: z.string().pipe(genderRule),
  phoneNumber: phoneNumberRule,
  occupation: occupationRule,
})

export type LoginFormValues = z.infer<typeof loginSchema>
export type AccountFormValues = z.infer<typeof accountSchema>
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>
export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>
export type ProfileFormInput = z.input<typeof profileSchema>
export type ProfileFormValues = z.output<typeof profileSchema>
