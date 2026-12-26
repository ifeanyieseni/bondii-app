"use client"

import React, { useState } from "react"
import { Controller, useWatch, type UseFormReturn } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { Input } from "@/components/ui/input"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { CalendarIcon, Camera } from "lucide-react"
import { format, subYears } from "date-fns"
import { cn } from "@/lib/utils"
import { getPhotoError, PHOTO_TYPES, readPhoto } from "@/lib/read-photo"
import {
  latestAllowedBirthDate,
  type ProfileFormInput,
  type ProfileFormValues,
} from "@/lib/auth-schemas"
import { GENDERS } from "@/lib/profile-rules"
import { formInputClassName, formLabelClassName } from "@/lib/form-styles"

interface ProfileStepProps {
  form: UseFormReturn<ProfileFormInput, unknown, ProfileFormValues>
  dialCode: string
  onNext: () => void
}

export function ProfileStep({ form, dialCode, onNext }: ProfileStepProps) {
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = form

  const photo = useWatch({ control, name: "photo" })
  const [isCalendarOpen, setIsCalendarOpen] = useState(false)
  const [latestBirthDate] = useState(latestAllowedBirthDate)

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    const message = getPhotoError(file)
    if (message) {
      setError("photo", { message })
    } else {
      try {
        setValue("photo", await readPhoto(file))
        clearErrors("photo")
      } catch {
        setError("photo", { message: "We couldn't read that photo. Try another one" })
      }
    }
    input.value = "" // Lets the same file be picked again.
  }

  return (
    <div className="flex flex-1 flex-col gap-8">
      <StepHeading title="Profile section" />
      <div className="flex flex-col items-center gap-3">
        <div className="relative">
          <div className="size-24 rounded-full bg-brand-surface flex items-center justify-center overflow-hidden border-2 border-dashed border-white/20">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview, nothing to optimize
              <img src={photo} alt="Your profile photo" className="size-full object-cover" />
            ) : (
              <Camera className="size-8 text-white/40" />
            )}
          </div>
          <label
            htmlFor="avatar-upload"
            className="absolute bottom-0 right-0 size-8 rounded-full bg-brand-gradient flex items-center justify-center cursor-pointer border-2 border-black has-focus-visible:ring-2 has-focus-visible:ring-brand-gold"
          >
            <span className="sr-only">Upload a profile photo</span>
            <Camera className="size-4 text-white" />
            <input
              id="avatar-upload"
              type="file"
              accept={PHOTO_TYPES}
              className="sr-only"
              onChange={handlePhotoChange}
            />
          </label>
        </div>
        <FieldError errors={[errors.photo]} />
      </div>

      <form noValidate onSubmit={handleSubmit(onNext)} className="flex flex-col gap-5">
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
            <FieldError errors={[errors.fullName]} />
          </FieldContent>
        </Field>

        <Controller
          control={control}
          name="dob"
          render={({ field }) => (
            <Field data-invalid={!!errors.dob}>
              <FieldLabel htmlFor="dob" className={formLabelClassName}>Date of birth</FieldLabel>
              <FieldContent>
                <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      ref={field.ref}
                      id="dob"
                      type="button"
                      variant="outline"
                      aria-invalid={!!errors.dob}
                      className={cn(
                        "w-full h-14 rounded-2xl bg-brand-surface border-none px-5 text-left text-base font-normal md:text-sm hover:bg-brand-surface hover:text-white aria-expanded:bg-brand-surface aria-expanded:text-white justify-start",
                        !field.value && "text-white/50"
                      )}
                    >
                      <CalendarIcon className="mr-2 size-4" />
                      {field.value ? format(field.value, "dd/MM/yyyy") : "DD/MM/YYYY"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 bg-brand-surface border-white/10" align="start">
                    <Calendar
                      mode="single"
                      captionLayout="dropdown"
                      reverseYears
                      startMonth={subYears(latestBirthDate, 82)}
                      endMonth={latestBirthDate}
                      defaultMonth={field.value ?? latestBirthDate}
                      disabled={{ after: latestBirthDate }}
                      selected={field.value}
                      onSelect={(date) => {
                        if (!date) return
                        field.onChange(date)
                        setIsCalendarOpen(false)
                      }}
                      autoFocus
                      className="text-white"
                      // The native month and year lists take their colours from this element.
                      classNames={{ dropdown: "absolute inset-0 bg-brand-surface text-white opacity-0" }}
                    />
                  </PopoverContent>
                </Popover>
                <FieldError errors={[errors.dob]} />
              </FieldContent>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="gender"
          render={({ field }) => (
            <Field data-invalid={!!errors.gender}>
              <FieldLabel htmlFor="gender" className={formLabelClassName}>Gender</FieldLabel>
              <FieldContent>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    ref={field.ref}
                    id="gender"
                    aria-invalid={!!errors.gender}
                    className="w-full data-[size=default]:h-14 rounded-2xl bg-brand-surface border-none px-5 text-base text-white md:text-sm hover:bg-brand-surface focus-visible:ring-2 focus-visible:ring-brand-orange/60 data-[placeholder]:text-white/50"
                  >
                    <SelectValue placeholder="Select your gender" />
                  </SelectTrigger>
                  <SelectContent className="bg-brand-surface border-white/10 text-white">
                    {GENDERS.map((gender) => (
                      <SelectItem key={gender.id} value={gender.id}>{gender.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[errors.gender]} />
              </FieldContent>
            </Field>
          )}
        />

        <Field data-invalid={!!errors.phoneNumber}>
          <FieldLabel htmlFor="phoneNumber" className={formLabelClassName}>Phone number</FieldLabel>
          <FieldContent>
            <div className="relative">
              <span className="absolute left-5 top-1/2 -translate-y-1/2 w-14 border-r border-white/10 text-base text-white/60 tabular-nums md:text-sm">
                {dialCode}
              </span>
              <Input
                {...register("phoneNumber")}
                id="phoneNumber"
                type="tel"
                autoComplete="tel-national"
                placeholder="Enter your phone number"
                aria-invalid={!!errors.phoneNumber}
                className={cn(formInputClassName, "pl-24")}
              />
            </div>
            <FieldError errors={[errors.phoneNumber]} />
          </FieldContent>
        </Field>

        <Field data-invalid={!!errors.occupation}>
          <FieldLabel htmlFor="occupation" className={formLabelClassName}>Occupation</FieldLabel>
          <FieldContent>
            <Input
              {...register("occupation")}
              id="occupation"
              autoComplete="organization-title"
              placeholder="Type in your occupation"
              aria-invalid={!!errors.occupation}
              className={formInputClassName}
            />
            <FieldError errors={[errors.occupation]} />
          </FieldContent>
        </Field>

        <Button
          type="submit"
          variant="brand"
          size="xl"
        >
          Continue
        </Button>
      </form>
    </div>
  )
}
