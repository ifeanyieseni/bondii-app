"use client"

import { Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { isYourTurn, xpOf, type GameCard } from "@/lib/game"

/** Opens the question game from the top of a chat. */
export function GameButton({ cards, onOpen }: { cards: GameCard[] | undefined; onOpen: () => void }) {
  if (cards === undefined) {
    return (
      <div className="px-6 pb-2">
        <Skeleton className="h-9 w-full" />
      </div>
    )
  }
  const waiting = cards.filter(isYourTurn).length
  return (
    <div className="px-6 pb-2">
      <Button type="button" variant="secondary" className="w-full justify-between" onClick={onOpen}>
        <span className="flex items-center gap-2">
          <Sparkles className="text-brand-gold" />
          Question game
        </span>
        <span className="flex items-center gap-2">
          {waiting > 0 && <Badge>Your turn: {waiting}</Badge>}
          <span className="text-xs text-muted-foreground tabular-nums">{xpOf(cards)} XP</span>
        </span>
      </Button>
    </div>
  )
}
