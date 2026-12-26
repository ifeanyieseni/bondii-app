"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { format, parseISO } from "date-fns"
import { useState } from "react"
import { Controller, useForm, useWatch, type Control, type FieldPath } from "react-hook-form"
import { api } from "@/convex/_generated/api"
import { DeleteAccount } from "@/components/profile/DeleteAccount"
import { InterestPicker } from "@/components/profile/InterestPicker"
import { PhotoManager } from "@/components/profile/PhotoManager"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { COUNTRIES, getDialCode, STATES_BY_COUNTRY } from "@/lib/locations"
import {
  GENDERS,
  LOOKING_FOR,
  profileEditRules,
  type ProfileEditInput,
  type ProfileEditValues,
} from "@/lib/profile-rules"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

type MyProfile = FunctionReturnType<typeof api.profiles.mine>

export function EditProfile() {
  const profile = useMemberQuery(api.profiles.mine, {})

  if (profile === undefined) {
    return (
      <div role="status" className="flex flex-col gap-6">
        <span className="sr-only">Loading your profile</span>
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="aspect-[4/5] rounded-2xl" />
          <Skeleton className="aspect-[4/5] rounded-2xl" />
          <Skeleton className="aspect-[4/5] rounded-2xl" />
        </div>
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <PhotoManager photos={profile.photos} note={profile.photoNote} />
      <Separator />
      <ProfileForm profile={profile} />
      <Separator />
      <DeleteAccount />
    </div>
  )
}

/** Starts from what was saved when the page opened, so live updates never overwrite typing. */
function ProfileForm({ profile }: { profile: MyProfile }) {
  const update = useMutation(api.profiles.update)
  const { run, isBusy, error } = useBusy()
  const [isSaved, setIsSaved] = useState(false)
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ProfileEditInput, unknown, ProfileEditValues>({
    resolver: zodResolver(profileEditRules),
    defaultValues: {
      fullName: profile.fullName,
      gender: profile.gender as ProfileEditInput["gender"],
      phoneNumber: profile.phoneNumber,
      occupation: profile.occupation,
      country: profile.country,
      region: profile.region,
      interests: profile.interests,
      lookingFor: profile.lookingFor as ProfileEditInput["lookingFor"],
    },
  })
  const country = useWatch({ control, name: "country" })
  const states = STATES_BY_COUNTRY[country]

  const onSubmit = async (values: ProfileEditValues) => {
    setIsSaved(false)
    setIsSaved(await run(() => update(values)))
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} onChange={() => setIsSaved(false)} className="flex flex-col gap-6">
      <h2 className="text-sm font-semibold">Your details</h2>

      <Field data-invalid={!!errors.fullName}>
        <FieldLabel htmlFor="fullName">Full name</FieldLabel>
        <Input {...register("fullName")} id="fullName" autoComplete="name" aria-invalid={!!errors.fullName} />
        <FieldDescription>Other members only see your first name.</FieldDescription>
        <FieldError errors={[errors.fullName]} />
      </Field>

      <Field>
        <FieldLabel htmlFor="birthday">Date of birth</FieldLabel>
        <Input id="birthday" value={format(parseISO(profile.birthDate), "d MMMM yyyy")} disabled readOnly />
        <FieldDescription>This can&apos;t be changed.</FieldDescription>
      </Field>

      <SelectField control={control} name="gender" label="Gender" options={GENDERS} />

      <Field data-invalid={!!errors.occupation}>
        <FieldLabel htmlFor="occupation">Occupation</FieldLabel>
        <Input
          {...register("occupation")}
          id="occupation"
          autoComplete="organization-title"
          aria-invalid={!!errors.occupation}
        />
        <FieldError errors={[errors.occupation]} />
      </Field>

      <SelectField
        control={control}
        name="country"
        label="Country"
        options={COUNTRIES.map(({ name }) => ({ id: name, label: name }))}
        onChanged={() => setValue("region", "")}
      />

      {states ? (
        <SelectField
          control={control}
          name="region"
          label="State"
          placeholder="Select your state"
          options={states.map((name) => ({ id: name, label: name }))}
        />
      ) : (
        <Field data-invalid={!!errors.region}>
          <FieldLabel htmlFor="region">State or region</FieldLabel>
          <Input
            {...register("region")}
            id="region"
            autoComplete="address-level1"
            aria-invalid={!!errors.region}
          />
          <FieldError errors={[errors.region]} />
        </Field>
      )}

      <Field data-invalid={!!errors.phoneNumber}>
        <FieldLabel htmlFor="phoneNumber">Phone number</FieldLabel>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground tabular-nums">{getDialCode(country)}</span>
          <Input
            {...register("phoneNumber")}
            id="phoneNumber"
            type="tel"
            autoComplete="tel-national"
            aria-invalid={!!errors.phoneNumber}
          />
        </div>
        <FieldDescription>Never shown to other members.</FieldDescription>
        <FieldError errors={[errors.phoneNumber]} />
      </Field>

      <SelectField control={control} name="lookingFor" label="Looking for" options={LOOKING_FOR} />

      <Controller
        control={control}
        name="interests"
        render={({ field }) => (
          <Field data-invalid={!!errors.interests}>
            <h2 className="text-sm font-semibold">Interests</h2>
            <InterestPicker
              selected={field.value}
              onChange={(interests) => {
                setIsSaved(false)
                field.onChange(interests)
              }}
            />
            <FieldError errors={[errors.interests].flat()} />
          </Field>
        )}
      />

      <div className="flex flex-col gap-3">
        {error && <FieldError>{error}</FieldError>}
        {isSaved && <p role="status" className="text-center text-sm">Your profile is saved</p>}
        <Button type="submit" variant="brand" size="xl" className="w-full" disabled={isBusy}>
          {isBusy ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  )
}

interface SelectFieldProps {
  control: Control<ProfileEditInput, unknown, ProfileEditValues>
  name: Exclude<FieldPath<ProfileEditInput>, "interests" | `interests.${number}`>
  label: string
  options: readonly { id: string; label: string }[]
  placeholder?: string
  onChanged?: () => void
}

function SelectField({ control, name, label, options, placeholder, onChanged }: SelectFieldProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Select
            value={field.value}
            onValueChange={(value) => {
              field.onChange(value)
              onChanged?.()
            }}
          >
            <SelectTrigger ref={field.ref} id={name} aria-invalid={fieldState.invalid} className="w-full">
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent position="popper">
              {options.map((option) => (
                <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}
