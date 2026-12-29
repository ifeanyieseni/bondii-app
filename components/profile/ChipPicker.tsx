"use client"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

interface ChipPickerProps {
  label: string
  options: readonly (string | { id: string; label: string })[]
  selected: string[]
  onChange: (selected: string[]) => void
}

/** Choose any number of short answers. */
export function ChipPicker({ label, options, selected, onChange }: ChipPickerProps) {
  const choices = options.map((item) => (typeof item === "string" ? { id: item, label: item } : item))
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
      {choices.map(({ id, label }) => (
        <ToggleGroupItem
          key={id}
          value={id}
          className="border-brand-gold/50 data-[state=on]:border-brand-gold data-[state=on]:bg-brand-gold data-[state=on]:text-black"
        >
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
