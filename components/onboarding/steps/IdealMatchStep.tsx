"use client"

import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { LOOKING_FOR } from "@/lib/profile-rules"
import { Heart, Users, HeartHandshake, Coffee } from "lucide-react"

const ICONS = {
  companionship: Heart,
  group_hangout: Users,
  serious_connection: HeartHandshake,
  casual_dating: Coffee,
}

interface IdealMatchStepProps {
  selected: string
  onChange: (match: string) => void
  onNext: () => void
}

export function IdealMatchStep({ selected, onChange, onNext }: IdealMatchStepProps) {
  return (
    <div className="flex flex-1 flex-col gap-8">
      <StepHeading
        title="What is your ideal match"
        description="Why exactly are you using this platform"
      />

      <div className="flex-1 flex flex-col justify-center">
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={4}
          aria-label="What you are looking for"
          value={selected}
          // Tapping the same one again sends "", which would leave nothing chosen.
          onValueChange={(match) => match && onChange(match)}
          className="grid w-full grid-cols-2"
        >
          {LOOKING_FOR.map((option) => {
            const Icon = ICONS[option.id]
            return (
              <ToggleGroupItem
                key={option.id}
                value={option.id}
                className="aspect-square h-auto flex-col gap-3 whitespace-normal data-[state=on]:border-brand-gold"
              >
                <span className="flex size-16 items-center justify-center rounded-full bg-white text-black">
                  <Icon className="size-8 fill-current" />
                </span>
                {option.label}
              </ToggleGroupItem>
            )
          })}
        </ToggleGroup>
      </div>

      <div className="mt-auto">
        <Button
          onClick={onNext}
          disabled={!selected}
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
