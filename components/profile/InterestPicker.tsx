"use client"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { INTERESTS } from "@/lib/profile-rules"
import { cn } from "@/lib/utils"

interface InterestPickerProps {
  selected: string[]
  onChange: (interests: string[]) => void
  className?: string
}

export function InterestPicker({ selected, onChange, className }: InterestPickerProps) {
  return (
    <ToggleGroup
      type="multiple"
      variant="outline"
      size="lg"
      spacing={3}
      aria-label="Interests"
      value={selected}
      onValueChange={onChange}
      className={cn("w-full flex-wrap", className)}
    >
      {INTERESTS.map((interest) => (
        <ToggleGroupItem
          key={interest}
          value={interest}
          className="border-brand-gold/50 data-[state=on]:border-brand-gold data-[state=on]:bg-brand-gold data-[state=on]:text-black"
        >
          {interest}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
