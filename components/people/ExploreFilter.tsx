"use client"

import { SlidersHorizontal } from "lucide-react"
import { useId, useState } from "react"
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupDescription,
  PopupFooter,
  PopupHeader,
  PopupTitle,
  PopupTrigger,
} from "@/components/popup/Popup"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { COUNTRIES, STATES_BY_COUNTRY } from "@/lib/locations"
import { NO_FILTERS, OLDEST, type Filters } from "@/lib/people-filter"
import { MINIMUM_AGE } from "@/lib/profile-rules"

const SHOW = [
  { id: "", label: "Everyone" },
  { id: "female", label: "Women" },
  { id: "male", label: "Men" },
]
const ANY = "any"

interface ExploreFilterProps {
  filters: Filters
  onChange: (filters: Filters) => void
  /** Off where the place is already settled, such as people in your own state. */
  hasPlace?: boolean
}

export function ExploreFilter({ filters, onChange, hasPlace = true }: ExploreFilterProps) {
  const [isOpen, setIsOpen] = useState(false)
  // Nothing changes behind the dialog until "Show people" is pressed.
  const [draft, setDraft] = useState(filters)

  const handleOpenChange = (open: boolean) => {
    if (open) setDraft(filters)
    setIsOpen(open)
  }
  const apply = (next: Filters) => {
    onChange(next)
    setIsOpen(false)
  }
  const [youngest, oldest] = draft.ages
  const states = STATES_BY_COUNTRY[draft.country]

  return (
    <Popup open={isOpen} onOpenChange={handleOpenChange}>
      <PopupTrigger>
        <Button type="button" variant="secondary" size="icon-lg" aria-label="Filter people">
          <SlidersHorizontal className="size-5 rotate-90" />
        </Button>
      </PopupTrigger>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>Filter people</PopupTitle>
          <PopupDescription>Choose who you would like to see.</PopupDescription>
        </PopupHeader>
        <PopupBody>
          <div role="group" aria-label="Show" className="flex gap-2">
            {SHOW.map((option) => (
              <Button
                key={option.id}
                type="button"
                variant={draft.gender === option.id ? "default" : "outline"}
                aria-pressed={draft.gender === option.id}
                onClick={() => setDraft({ ...draft, gender: option.id })}
              >
                {option.label}
              </Button>
            ))}
          </div>
          {hasPlace && (
            <>
              <PlaceSelect
                label="Country"
                anyLabel="Anywhere"
                options={COUNTRIES}
                value={draft.country}
                onChange={(country) => setDraft({ ...draft, country, region: "" })}
              />
              {/* Other countries have no list to pick from, because members type their own region. */}
              {(!draft.country || states) && (
                <PlaceSelect
                  label="State"
                  anyLabel={draft.country ? "All states" : "Choose a country first"}
                  options={states ?? []}
                  value={draft.region}
                  onChange={(region) => setDraft({ ...draft, region })}
                  disabled={!states}
                />
              )}
            </>
          )}
          <div className="flex flex-col gap-3">
            <div className="flex justify-between gap-2">
              <span className="font-medium">Age</span>
              <span className="tabular-nums">
                {youngest} to {oldest === OLDEST ? `${OLDEST}+` : oldest}
              </span>
            </div>
            <Slider
              data-vaul-no-drag // Sliding an age shouldn't drag the whole pop-up
              aria-label="Age range"
              value={draft.ages}
              min={MINIMUM_AGE}
              max={OLDEST}
              onValueChange={(ages) => setDraft({ ...draft, ages })}
            />
          </div>
        </PopupBody>
        <PopupFooter>
          <Button type="button" variant="outline" onClick={() => apply(NO_FILTERS)}>Clear</Button>
          <Button type="button" onClick={() => apply(draft)}>Show people</Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}

interface PlaceSelectProps {
  label: string
  /** The first choice, which filters nothing out. */
  anyLabel: string
  options: string[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

function PlaceSelect({ label, anyLabel, options, value, onChange, disabled }: PlaceSelectProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value || ANY}
        onValueChange={(next) => onChange(next === ANY ? "" : next)}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        {/* A list that stays put while a finger scrolls it. The default one grows, and taps miss. */}
        <SelectContent position="popper">
          <SelectItem value={ANY}>{anyLabel}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option} value={option}>{option}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
