"use client"

import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { LOOKING_FOR } from "@/lib/profile-rules"
import { cn } from "@/lib/utils"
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
        <div className="grid grid-cols-2 gap-4">
          {LOOKING_FOR.map((option) => {
            const Icon = ICONS[option.id]
            const isSelected = selected === option.id
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onChange(option.id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-3 p-4 rounded-3xl border-2 transition-colors aspect-square",
                  isSelected
                    ? "bg-brand-surface border-brand-gold"
                    : "bg-black border-white/10 hover:border-white/30 hover:bg-brand-surface"
                )}
              >
                <div className="flex size-16 items-center justify-center rounded-full bg-white text-black">
                  <Icon className="size-8 fill-current" />
                </div>
                <span className={cn(
                  "text-center text-sm font-medium transition-colors",
                  isSelected ? "text-white" : "text-white/60"
                )}>
                  {option.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-auto">
        <Button
          onClick={onNext}
          disabled={!selected}
          variant="brand"
          size="xl"
        >
          Continue
        </Button>
      </div>
    </div>
  )
}
