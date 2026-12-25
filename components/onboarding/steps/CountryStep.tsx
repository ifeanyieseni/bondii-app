"use client"

import { LocationPicker } from "@/components/onboarding/steps/LocationPicker"
import { COUNTRIES } from "@/lib/locations"

const COUNTRY_NAMES = COUNTRIES.map((country) => country.name)

interface CountryStepProps {
  selectedCountry: string
  onSelect: (country: string) => void
}

export function CountryStep({ selectedCountry, onSelect }: CountryStepProps) {
  return (
    <LocationPicker
      title="Select your country"
      searchPlaceholder="Search country"
      options={COUNTRY_NAMES}
      selected={selectedCountry}
      onSelect={onSelect}
    />
  )
}
