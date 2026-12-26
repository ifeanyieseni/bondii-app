"use client"

import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { InterestPicker } from "@/components/profile/InterestPicker"

interface InterestsStepProps {
  selected: string[]
  onChange: (interests: string[]) => void
  onNext: () => void
}

export function InterestsStep({ selected, onChange, onNext }: InterestsStepProps) {
  return (
    <div className="flex flex-1 flex-col gap-8">
      <StepHeading
        title="Select your interest"
        description="Pick what you enjoy so we can suggest better matches"
      />

      <InterestPicker selected={selected} onChange={onChange} className="justify-center" />

      <div className="mt-auto">
        <Button
          onClick={onNext}
          disabled={selected.length === 0}
          variant="brand"
          size="xl"
          className="w-full"
        >
          Continue
        </Button>
      </div>
    </div>
  )
}
