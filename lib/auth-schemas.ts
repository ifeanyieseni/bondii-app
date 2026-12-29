import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/email-password"
import * as z from "zod"

const email = z.string().trim().email("Enter a valid email address")

const newPassword = {
  password: z
    .string()
    .min(DEFAULT_MIN_PASSWORD_LENGTH, `Password must be at least ${DEFAULT_MIN_PASSWORD_LENGTH} characters`),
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

export type LoginFormValues = z.infer<typeof loginSchema>
export type AccountFormValues = z.infer<typeof accountSchema>
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>
export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>
