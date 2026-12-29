"use client"

import { useWatch, type UseFormReturn } from "react-hook-form"
import { StateField } from "@/components/form/StateField"
import { SelectAnswer } from "@/components/onboarding/SelectAnswer"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { formComboboxClassName, formInputClassName, formLabelClassName } from "@/lib/form-styles"
import { COUNTRIES, STATES_BY_COUNTRY } from "@/lib/locations"
import type { ProfileInput, ProfileValues } from "@/lib/profile-rules"

const toOptions = (names: string[]) => names.map((name) => ({ id: name, label: name }))

interface PlaceStepProps {
  form: UseFormReturn<ProfileInput, unknown, ProfileValues>
}

export function PlaceStep({ form }: PlaceStepProps) {
  const { control, register, setValue, formState: { errors } } = form
  const country = useWatch({ control, name: "country" })
  const states = STATES_BY_COUNTRY[country]

  return (
    <>
      <StepHeading title="Where do you live?" description="We show you people near you first" />

      <div className="flex flex-col gap-5">
        <SelectAnswer
          control={control}
          name="country"
          label="Country"
          placeholder="Select your country"
          options={toOptions(COUNTRIES)}
          onChanged={() => setValue("region", "")}
        />
        {states ? (
          <StateField
            control={control}
            name="region"
            states={states}
            labelClassName={formLabelClassName}
            className={formComboboxClassName}
          />
        ) : (
          <Field data-invalid={!!errors.region}>
            <FieldLabel htmlFor="region" className={formLabelClassName}>State or region</FieldLabel>
            <FieldContent>
              <Input
                {...register("region")}
                id="region"
                autoComplete="address-level1"
                placeholder="Enter your state or region"
                aria-invalid={!!errors.region}
                className={formInputClassName}
              />
              <FieldError errors={[errors.region]} />
            </FieldContent>
          </Field>
        )}
      </div>
    </>
  )
}
