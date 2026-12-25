import { Calendar, Clock, MapPin } from "lucide-react"
import type { Outing } from "@/components/outings/OutingCard"
import { formatDay, formatTimes } from "@/lib/format-outing"

/** When and where, for both the card and the details page. */
export function OutingFacts({ outing }: { outing: Outing }) {
  const facts = [
    { icon: Calendar, label: "Date", value: formatDay(outing.startsAt) },
    { icon: Clock, label: "Time", value: formatTimes(outing.startsAt, outing.endsAt) },
    { icon: MapPin, label: "Area", value: outing.area },
  ]
  return (
    <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
      {facts.map(({ icon: Icon, label, value }) => (
        <li key={label} className="flex items-center gap-2">
          <Icon aria-hidden className="size-4 shrink-0" />
          <span className="sr-only">{label}: </span>
          <span className="min-w-0 break-words">{value}</span>
        </li>
      ))}
    </ul>
  )
}
