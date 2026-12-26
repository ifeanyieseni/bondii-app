"use client"

import { useState } from "react"
import { Camera, Coffee, Heart, HeartHandshake, Users } from "lucide-react"
import { Controller, type UseFormReturn } from "react-hook-form"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { PhotoInput } from "@/components/photos/PhotoInput"
import { Field, FieldError, FieldTitle } from "@/components/ui/field"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { formLabelClassName } from "@/lib/form-styles"
import { LOOKING_FOR, type ProfileInput, type ProfileValues } from "@/lib/profile-rules"

const ICONS = {
  companionship: Heart,
  group_hangout: Users,
  serious_connection: HeartHandshake,
  casual_dating: Coffee,
}

interface MatchStepProps {
  form: UseFormReturn<ProfileInput, unknown, ProfileValues>
  photo: string | null
  onPhoto: (photo: string) => void
  isSaving: boolean
}

export function MatchStep({ form, photo, onPhoto, isSaving }: MatchStepProps) {
  const [photoError, setPhotoError] = useState<string | null>(null)

  return (
    <>
      <StepHeading title="What are you looking for?" />

      <Controller
        control={form.control}
        name="lookingFor"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <ToggleGroup
              type="single"
              variant="outline"
              size="lg"
              spacing={2}
              orientation="vertical"
              aria-label="What you are looking for"
              disabled={isSaving}
              value={field.value}
              // Tapping the same one again sends "", which would leave nothing chosen.
              onValueChange={(match) => match && field.onChange(match)}
              className="w-full"
            >
              {LOOKING_FOR.map((option) => {
                const Icon = ICONS[option.id]
                return (
                  <ToggleGroupItem
                    key={option.id}
                    value={option.id}
                    className="w-full justify-start gap-3 data-[state=on]:border-brand-gold"
                  >
                    <Icon aria-hidden />
                    {option.label}
                  </ToggleGroupItem>
                )
              })}
            </ToggleGroup>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />

      <Field data-invalid={!!photoError}>
        <FieldTitle className={formLabelClassName}>Your photo</FieldTitle>
        <label className="flex cursor-pointer items-center gap-4 rounded-2xl has-focus-visible:ring-2 has-focus-visible:ring-brand-gold">
          <span className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-white/20 bg-brand-surface">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview, nothing to optimize
              <img src={photo} alt="Your photo" className="size-full object-cover" />
            ) : (
              <Camera aria-hidden className="size-8 text-white/40" />
            )}
          </span>
          <span className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand-gold">
              {photo ? "Change your photo" : "Add a photo"}
            </span>
            <span className="text-sm text-white/60">
              We check every photo before other members can see it.
            </span>
          </span>
          <PhotoInput disabled={isSaving} onPhoto={onPhoto} onError={setPhotoError} />
        </label>
        {photoError && <FieldError>{photoError}</FieldError>}
      </Field>
    </>
  )
}
