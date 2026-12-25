"use client"

import { SlidersHorizontal } from "lucide-react"
import { useId, useState } from "react"
import { CircularIconButton } from "@/components/ui/circular-icon-button"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { COUNTRIES } from "@/lib/locations"
import { MINIMUM_AGE } from "@/lib/profile-rules"

/** The slider's top end means "this age or older". */
export const OLDEST = 70
export const NO_FILTERS = { gender: "", country: "", ages: [MINIMUM_AGE, OLDEST] }
export type Filters = typeof NO_FILTERS

const SHOW = [
  { id: "", label: "Everyone" },
  { id: "female", label: "Women" },
  { id: "male", label: "Men" },
]
const ANYWHERE = "anywhere"

interface ExploreFilterProps {
  filters: Filters
  onChange: (filters: Filters) => void
}

export function ExploreFilter({ filters, onChange }: ExploreFilterProps) {
  const id = useId()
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

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <CircularIconButton
          icon={SlidersHorizontal}
          type="button"
          aria-label="Filter people"
          iconClassName="rotate-90"
        />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Filter people</DialogTitle>
          <DialogDescription>Choose who you would like to see.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-6">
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
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-country`}>Country</Label>
            <Select
              value={draft.country || ANYWHERE}
              onValueChange={(value) =>
                setDraft({ ...draft, country: value === ANYWHERE ? "" : value })
              }
            >
              <SelectTrigger id={`${id}-country`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANYWHERE}>Anywhere</SelectItem>
                {COUNTRIES.map(({ name }) => (
                  <SelectItem key={name} value={name}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex justify-between gap-2">
              <span className="font-medium">Age</span>
              <span className="tabular-nums">
                {youngest} to {oldest === OLDEST ? `${OLDEST}+` : oldest}
              </span>
            </div>
            <Slider
              aria-label="Age range"
              value={draft.ages}
              min={MINIMUM_AGE}
              max={OLDEST}
              onValueChange={(ages) => setDraft({ ...draft, ages })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => apply(NO_FILTERS)}>Clear</Button>
          <Button type="button" onClick={() => apply(draft)}>Show people</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
