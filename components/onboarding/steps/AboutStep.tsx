"use client"

import { useState } from "react"
import { format, parseISO, subYears } from "date-fns"
import { CalendarIcon } from "lucide-react"
import { Controller, type UseFormReturn } from "react-hook-form"
import { SelectAnswer } from "@/components/onboarding/SelectAnswer"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formInputClassName, formLabelClassName } from "@/lib/form-styles"
import { GENDERS, MINIMUM_AGE, type ProfileInput, type ProfileValues } from "@/lib/profile-rules"
import { cn } from "@/lib/utils"

interface AboutStepProps {
  form: UseFormReturn<ProfileInput, unknown, ProfileValues>
}

export function AboutStep({ form }: AboutStepProps) {
  const { control, register, formState: { errors } } = form
  const [isCalendarOpen, setIsCalendarOpen] = useState(false)
  const [latestBirthDate] = useState(() => subYears(new Date(), MINIMUM_AGE))

  return (
    <>
      <StepHeading title="About you" />

      <div className="flex flex-col gap-5">
        <Field data-invalid={!!errors.fullName}>
          <FieldLabel htmlFor="fullName" className={formLabelClassName}>Full name</FieldLabel>
          <FieldContent>
            <Input
              {...register("fullName")}
              id="fullName"
              autoComplete="name"
              placeholder="Enter your full name"
              aria-invalid={!!errors.fullName}
              className={formInputClassName}
            />
            <FieldDescription>Other members only see your first name.</FieldDescription>
            <FieldError errors={[errors.fullName]} />
          </FieldContent>
        </Field>

        <Controller
          control={control}
          name="birthDate"
          render={({ field }) => {
            const chosen = field.value ? parseISO(field.value) : undefined
            return (
              <Field data-invalid={!!errors.birthDate}>
                <FieldLabel htmlFor="birthDate" className={formLabelClassName}>Date of birth</FieldLabel>
                <FieldContent>
                  <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        ref={field.ref}
                        id="birthDate"
                        type="button"
                        variant="outline"
                        aria-invalid={!!errors.birthDate}
                        className={cn(
                          "w-full h-14 rounded-2xl bg-brand-surface border-none px-5 text-left text-base font-normal md:text-sm hover:bg-brand-surface hover:text-white aria-expanded:bg-brand-surface aria-expanded:text-white justify-start",
                          !chosen && "text-white/50"
                        )}
                      >
                        <CalendarIcon className="mr-2 size-4" />
                        {chosen ? format(chosen, "dd/MM/yyyy") : "DD/MM/YYYY"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 bg-brand-surface border-white/10" align="start">
                      <Calendar
                        mode="single"
                        captionLayout="dropdown"
                        reverseYears
                        startMonth={subYears(latestBirthDate, 82)}
                        endMonth={latestBirthDate}
                        defaultMonth={chosen ?? latestBirthDate}
                        disabled={{ after: latestBirthDate }}
                        selected={chosen}
                        onSelect={(date) => {
                          if (!date) return
                          field.onChange(format(date, "yyyy-MM-dd"))
                          setIsCalendarOpen(false)
                        }}
                        autoFocus
                        className="text-white"
                        // The native month and year lists take their colours from this element.
                        classNames={{ dropdown: "absolute inset-0 bg-brand-surface text-white opacity-0" }}
                      />
                    </PopoverContent>
                  </Popover>
                  <FieldError errors={[errors.birthDate]} />
                </FieldContent>
              </Field>
            )
          }}
        />

        <SelectAnswer
          control={control}
          name="gender"
          label="Gender"
          placeholder="Select your gender"
          options={GENDERS}
        />
      </div>
    </>
  )
}
