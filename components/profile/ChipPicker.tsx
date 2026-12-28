"use client"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

interface ChipPickerProps {
  label: string
  options: string[]
  selected: string[]
  onChange: (selected: string[]) => void
}

/** Choose any number of short answers. */
export function ChipPicker({ label, options, selected, onChange }: ChipPickerProps) {
  return (
    <ToggleGroup
      type="multiple"
      variant="outline"
      size="lg"
      spacing={3}
      aria-label={label}
      value={selected}
      onValueChange={onChange}
      className="w-full flex-wrap"
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option}
          value={option}
          className="border-brand-gold/50 data-[state=on]:border-brand-gold data-[state=on]:bg-brand-gold data-[state=on]:text-black"
        >
          {option}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
