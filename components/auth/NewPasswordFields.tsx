import type { FieldError as FormFieldError, UseFormRegisterReturn } from "react-hook-form"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"
import { PasswordInput } from "@/components/auth/PasswordInput"
import { formInputClassName, formLabelClassName } from "@/lib/form-styles"

interface NewPasswordFieldsProps {
  password: UseFormRegisterReturn
  confirmPassword: UseFormRegisterReturn
  errors: { password?: FormFieldError; confirmPassword?: FormFieldError }
}

export function NewPasswordFields({ password, confirmPassword, errors }: NewPasswordFieldsProps) {
  return (
    <>
      <Field data-invalid={!!errors.password}>
        <FieldLabel htmlFor="password" className={formLabelClassName}>Password</FieldLabel>
        <FieldContent>
          <PasswordInput
            {...password}
            id="password"
            autoComplete="new-password"
            placeholder="Create a password"
            aria-invalid={!!errors.password}
            className={formInputClassName}
          />
          <FieldError errors={[errors.password]} />
        </FieldContent>
      </Field>

      <Field data-invalid={!!errors.confirmPassword}>
        <FieldLabel htmlFor="confirmPassword" className={formLabelClassName}>Confirm password</FieldLabel>
        <FieldContent>
          <PasswordInput
            {...confirmPassword}
            id="confirmPassword"
            autoComplete="new-password"
            placeholder="Rewrite your password"
            aria-invalid={!!errors.confirmPassword}
            className={formInputClassName}
          />
          <FieldError errors={[errors.confirmPassword]} />
        </FieldContent>
      </Field>
    </>
  )
}
