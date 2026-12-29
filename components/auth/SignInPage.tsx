"use client"

import { ChevronLeft } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { useSignInWithEmailPassword } from "@convex-dev/auth/methods/email-password/react"
import { zodResolver } from "@hookform/resolvers/zod"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { GoogleSignIn } from "@/components/auth/GoogleSignIn"
import { GuidelinesNotice } from "@/components/auth/GuidelinesNotice"
import { PasswordInput } from "@/components/auth/PasswordInput"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { loginSchema, type LoginFormValues } from "@/lib/auth-schemas"
import { authErrorMessage } from "@/lib/error-message"
import { formInputClassName, formLabelClassName, inlineLinkClassName } from "@/lib/form-styles"

export default function SignInPage({ isReturning }: { isReturning: boolean }) {
  const router = useRouter()
  const { signIn } = useSignInWithEmailPassword(api.auth)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })

  const onSubmit = async ({ email, password }: LoginFormValues) => {
    const result = await signIn({ email, password })
    if (result.status === "complete") {
      router.replace("/dashboard")
      return
    }
    // The server answers the same for a wrong password and an unknown email, so nobody
    // can find out here who has a Bondii account.
    const { userError } = result
    const message =
      userError.error === "RATE_LIMITED" || userError.error === "OTHER_ERROR"
        ? authErrorMessage(userError)
        : "That email and password don't match. If you never typed the code we emailed you, sign up again"
    setError("root", { message })
  }

  return (
    <div className="min-h-svh bg-black text-white flex flex-col font-sans overflow-y-auto">
      <div className="relative w-full h-48 bg-brand-surface overflow-hidden rounded-b-[40px]">
        <Image
          src="/images/login-header.png"
          alt=""
          fill
          sizes="(max-width: 448px) 100vw, 448px"
          className="object-cover opacity-80"
          priority
        />
        <div className="absolute inset-0 bg-black/20" />
        {/* Not the page before this one, because that may be one that sent them here to log in. */}
        <Button asChild variant="secondary" size="icon-lg" className="absolute left-6 top-safe-6">
          <Link href="/" aria-label="Go back"><ChevronLeft className="size-6" /></Link>
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-8 px-6 pt-8 pb-16">
        <StepHeading title="Welcome back" />

        <div className="flex flex-col gap-5">
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
          <Field data-invalid={!!errors.email}>
            <FieldLabel htmlFor="email" className={formLabelClassName}>Email</FieldLabel>
            <Input
              {...register("email")}
              id="email"
              type="email"
              autoComplete="username"
              placeholder="Enter your email address"
              aria-invalid={!!errors.email}
              className={formInputClassName}
            />
            <FieldError errors={[errors.email]} />
          </Field>

          <Field data-invalid={!!errors.password}>
            <FieldLabel htmlFor="password" className={formLabelClassName}>Password</FieldLabel>
            <PasswordInput
              {...register("password")}
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={!!errors.password}
              className={formInputClassName}
            />
            <FieldError errors={[errors.password]} />
            <Link
              href="/forgot-password"
              className="w-fit text-sm text-white/60 underline-offset-4 transition-colors hover:text-white hover:underline"
            >
              Forgot your password?
            </Link>
          </Field>
          <FieldError errors={[errors.root]} />

          <Button
            type="submit"
            disabled={isSubmitting}
            variant="brand"
            size="xl"
            className="mt-2 w-full"
          >
            {isSubmitting ? "Logging in…" : "Log in"}
          </Button>
        </form>

        <GoogleSignIn isReturning={isReturning}>
          {/* Google makes an account for anyone who doesn't have one yet. */}
          <GuidelinesNotice />
        </GoogleSignIn>
        </div>

        <div className="mt-auto text-center text-sm text-white/60">
          Do not have an account?{" "}
          <Link href="/signup" className={inlineLinkClassName}>
            Sign up
          </Link>
        </div>
      </div>
    </div>
  )
}
