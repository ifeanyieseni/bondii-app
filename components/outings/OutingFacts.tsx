import { Calendar, Clock, MapPin, Navigation, User } from "lucide-react"
import type { Outing } from "@/components/outings/OutingCard"
import { formatDay, formatPlace, formatTimes } from "@/lib/format-outing"

interface OutingFactsProps {
  outing: Pick<Outing, "startsAt" | "endsAt" | "area" | "region">
  /** Left out where the host is shown on their own. */
  host?: string
  meetingPoint?: string | null
}

/** When, where and with whom. */
export function OutingFacts({ outing, host, meetingPoint }: OutingFactsProps) {
  const facts = [
    { icon: Calendar, label: "Date", value: formatDay(outing.startsAt) },
    { icon: Clock, label: "Time", value: formatTimes(outing.startsAt, outing.endsAt) },
    { icon: MapPin, label: "Area", value: formatPlace(outing) },
    ...(meetingPoint ? [{ icon: Navigation, label: "Meeting point", value: meetingPoint }] : []),
    ...(host ? [{ icon: User, label: "Host", value: `Hosted by ${host}` }] : []),
  ]
  return (
    <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
      {facts.map(({ icon: Icon, label, value }) => (
        <li key={label} className="flex items-start gap-2">
          <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span className="sr-only">{label}: </span>
          <span className="min-w-0 break-words">{value}</span>
        </li>
      ))}
    </ul>
  )
}
