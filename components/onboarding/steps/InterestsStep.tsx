"use client"

import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { INTERESTS } from "@/lib/profile-rules"
import { cn } from "@/lib/utils"

interface InterestsStepProps {
  selected: string[]
  onChange: (interests: string[]) => void
  onNext: () => void
}

export function InterestsStep({ selected, onChange, onNext }: InterestsStepProps) {
  const toggleInterest = (interest: string) => {
    onChange(
      selected.includes(interest)
        ? selected.filter((item) => item !== interest)
        : [...selected, interest]
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-8">
      <StepHeading
        title="Select your interest"
        description="Pick what you enjoy so we can suggest better matches"
      />

        <div className="flex flex-wrap justify-center gap-3">
          {INTERESTS.map((interest) => {
            const isSelected = selected.includes(interest)
            return (
              <button
                key={interest}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleInterest(interest)}
                className={cn(
                  "px-4 py-2.5 rounded-full border text-sm font-medium transition-colors",
                  isSelected
                    ? "bg-brand-gold text-black border-brand-gold"
                    : "bg-transparent text-white border-brand-gold/50 hover:border-brand-gold hover:bg-brand-gold/10"
                )}
              >
                {interest}
              </button>
            )
          })}
        </div>

      <div className="mt-auto">
        <Button
          onClick={onNext}
          disabled={selected.length === 0}
          variant="brand"
          size="xl"
        >
          Continue
        </Button>
      </div>
    </div>
  )
}
