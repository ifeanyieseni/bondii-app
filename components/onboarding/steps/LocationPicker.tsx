"use client"

import React, { useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { ScrollArea } from "@/components/ui/scroll-area"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { formInputClassName } from "@/lib/form-styles"
import { cn } from "@/lib/utils"

interface LocationPickerProps {
  title: string
  searchPlaceholder: string
  options: string[]
  selected: string
  onSelect: (option: string) => void
}

export function LocationPicker({
  title,
  searchPlaceholder,
  options,
  selected,
  onSelect,
}: LocationPickerProps) {
  const [searchQuery, setSearchQuery] = useState("")

  const filteredOptions = options.filter((option) =>
    option.toLowerCase().includes(searchQuery.trim().toLowerCase())
  )

  return (
    <div className="flex flex-1 flex-col gap-8">
      <StepHeading title={title} />

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50" />
        <Input
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className={cn(formInputClassName, "rounded-full pl-12")}
        />
      </div>

      <div className="flex-1 min-h-0 pt-2">
        {filteredOptions.length === 0 && (
          <p role="status" className="py-6 text-center text-sm text-white/60">
            No match for “{searchQuery.trim()}”
          </p>
        )}
        <ScrollArea className="h-full pr-2">
          <RadioGroup value={selected} className="flex flex-col gap-0">
            {filteredOptions.map((option) => (
              <div key={option} className="group relative">
                {/* The row handles the click so choosing the current answer again still continues. */}
                <div
                  onClick={() => onSelect(option)}
                  className="flex items-center justify-between py-6 cursor-pointer active:bg-white/5 transition-colors"
                >
                  <Label className="text-base font-medium cursor-pointer flex-1">
                    {option}
                  </Label>
                  <RadioGroupItem
                    value={option}
                    aria-label={option}
                    className="size-5 border-2 border-white/20 text-brand-gold data-[state=checked]:border-brand-gold data-[state=checked]:text-brand-gold"
                  />
                </div>
                {/* Separator Line */}
                <div className="h-px bg-white/10 w-full" />
              </div>
            ))}
          </RadioGroup>
        </ScrollArea>
      </div>
    </div>
  )
}
