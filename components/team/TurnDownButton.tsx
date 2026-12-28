import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface TurnDownButtonProps<Reason extends string> {
  reasons: readonly { id: Reason; label: string }[]
  isBusy: boolean
  onChoose: (reason: Reason) => void
}

/** Says no with a reason, which the member gets to see. */
export function TurnDownButton<Reason extends string>({ reasons, isBusy, onChoose }: TurnDownButtonProps<Reason>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" disabled={isBusy}>Turn down</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {reasons.map(({ id, label }) => (
          <DropdownMenuItem key={id} onSelect={() => onChoose(id)}>{label}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
