"use client"

import { INTERESTS } from "@/lib/profile-rules"
import { cn } from "@/lib/utils"

interface InterestPickerProps {
  selected: string[]
  onChange: (interests: string[]) => void
  className?: string
}

export function InterestPicker({ selected, onChange, className }: InterestPickerProps) {
  const toggleInterest = (interest: string) => {
    onChange(
      selected.includes(interest)
        ? selected.filter((item) => item !== interest)
        : [...selected, interest]
    )
  }

  return (
    <div className={cn("flex flex-wrap gap-3", className)}>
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
  )
}
