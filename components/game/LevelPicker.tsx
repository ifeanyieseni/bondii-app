import { Lock } from "lucide-react"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { highestLevel, LEVELS, nextCard, QUESTIONS, xpOf, type GameCard } from "@/lib/game"

const ALL_XP = QUESTIONS.reduce((total, { level }) => total + LEVELS[level].xp, 0)

interface LevelPickerProps {
  cards: GameCard[]
  level: number | undefined
  onChange: (level: number) => void
}

/** How far the two have come, and which level to play. */
export function LevelPicker({ cards, level, onChange }: LevelPickerProps) {
  const xp = xpOf(cards)
  const highest = highestLevel(xp)
  const next = LEVELS.at(highest + 1)
  const from = LEVELS[highest].opensAt
  const to = next?.opensAt ?? ALL_XP
  const summary = next
    ? `${xp} XP together. ${to - xp} more opens ${next.name}.`
    : `${xp} of ${ALL_XP} XP together`

  return (
    // Makes way for the question when a keyboard leaves little height.
    <div className="flex flex-col gap-3 [@media(max-height:500px)]:hidden">
      <div className="flex flex-col gap-2">
        <Progress
          aria-label="Progress to the next level"
          aria-valuetext={summary}
          value={((xp - from) / (to - from)) * 100}
        />
        <p className="text-xs text-muted-foreground tabular-nums">{summary}</p>
      </div>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        aria-label="Level"
        className="w-full"
        value={level === undefined ? "" : String(level)}
        // Tapping the same one again sends "", which would leave nothing chosen.
        onValueChange={(value) => value && onChange(Number(value))}
      >
        {LEVELS.map(({ name }, index) => (
          <ToggleGroupItem
            key={name}
            value={String(index)}
            // Also when there is nothing to answer there for now.
            disabled={nextCard(cards, [], index) === undefined}
            className="flex-1"
          >
            {index > highest && <Lock aria-label="Locked" />}
            {name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}
