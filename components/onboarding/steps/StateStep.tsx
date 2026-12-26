"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { formInputClassName, formLabelClassName } from "@/lib/form-styles"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel } from "@/components/ui/field"
import { LocationPicker } from "@/components/onboarding/steps/LocationPicker"
import { STATES_BY_COUNTRY } from "@/lib/locations"

interface StateStepProps {
  country: string
  selectedState: string
  onSelect: (state: string) => void
}

export function StateStep({ country, selectedState, onSelect }: StateStepProps) {
  const states = STATES_BY_COUNTRY[country]

  if (!states) {
    return <RegionForm country={country} initialRegion={selectedState} onSelect={onSelect} />
  }

  return (
    <LocationPicker
      title="Select your state"
      searchPlaceholder="Search state"
      options={states}
      selected={selectedState}
      onSelect={onSelect}
    />
  )
}

interface RegionFormProps {
  country: string
  initialRegion: string
  onSelect: (region: string) => void
}

function RegionForm({ country, initialRegion, onSelect }: RegionFormProps) {
  const [region, setRegion] = useState(initialRegion)
  const trimmedRegion = region.trim()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (trimmedRegion) onSelect(trimmedRegion)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-8">
      <StepHeading title={`Where in ${country}?`} />

      <Field>
        <FieldLabel htmlFor="region" className={formLabelClassName}>
          State or region
        </FieldLabel>
        <Input
          id="region"
          autoComplete="address-level1"
          placeholder="Enter your state or region"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className={formInputClassName}
        />
      </Field>

      <Button
        type="submit"
        disabled={!trimmedRegion}
        variant="brand"
        size="xl"
        className="mt-auto w-full"
      >
        Continue
      </Button>
    </form>
  )
}
