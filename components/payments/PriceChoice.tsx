import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatPrice } from "@/lib/format-outing"

interface PriceChoiceProps<Id extends string> {
  /** What is being chosen, for a screen reader. */
  label: string
  options: readonly { id: Id; label: React.ReactNode; priceKobo: number }[]
  value: Id
  onChange: (id: Id) => void
}

/** One thing to buy out of a few, each with its price. */
export function PriceChoice<Id extends string>({ label, options, value, onChange }: PriceChoiceProps<Id>) {
  return (
    <RadioGroup aria-label={label} value={value} onValueChange={(id) => onChange(id as Id)}>
      {options.map((option) => (
        <div key={option.id} className="flex items-center gap-3">
          <RadioGroupItem id={option.id} value={option.id} />
          <Label htmlFor={option.id} className="flex-1">
            {option.label}
            <span className="ml-auto tabular-nums">{formatPrice(option.priceKobo)}</span>
          </Label>
        </div>
      ))}
    </RadioGroup>
  )
}
