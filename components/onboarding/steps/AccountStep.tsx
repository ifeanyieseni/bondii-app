"use client"

import Link from "next/link"
import type { UseFormReturn } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"
import { GoogleSignIn } from "@/components/auth/GoogleSignIn"
import { GuidelinesNotice } from "@/components/auth/GuidelinesNotice"
import { NewPasswordFields } from "@/components/auth/NewPasswordFields"
import { StepHeading } from "@/components/onboarding/StepHeading"
import type { AccountFormValues } from "@/lib/auth-schemas"
import { formInputClassName, formLabelClassName, inlineLinkClassName } from "@/lib/form-styles"

interface AccountStepProps {
  form: UseFormReturn<AccountFormValues>
  onNext: () => Promise<unknown>
  /** True when Google has just sent the person back here. */
  isReturning: boolean
}

export function AccountStep({ form, onNext, isReturning }: AccountStepProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form

  return (
    <div className="flex-1 flex flex-col justify-between gap-8">
      <div className="flex flex-col gap-5">
      <div className="mb-3"><StepHeading title="Create your account" /></div>
      <form noValidate onSubmit={handleSubmit(onNext)} className="flex flex-col gap-5">
        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="email" className={formLabelClassName}>Email</FieldLabel>
          <FieldContent>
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
          </FieldContent>
        </Field>

        <NewPasswordFields
          password={register("password")}
          confirmPassword={register("confirmPassword")}
          errors={errors}
        />
        <FieldError errors={[errors.root]} />

        <Button
          type="submit"
          disabled={isSubmitting}
          variant="brand"
          size="xl"
          className="mt-2 w-full"
        >
          {isSubmitting ? "Creating your account…" : "Create an account"}
        </Button>
      </form>

      <GoogleSignIn isReturning={isReturning} />
      <GuidelinesNotice />
      </div>

      {/* Footer */}
      <div className="text-center text-sm text-white/60">
        Already have an account?{" "}
        <Link href="/login" className={inlineLinkClassName}>
          Log in
        </Link>
      </div>
    </div>
  )
}
