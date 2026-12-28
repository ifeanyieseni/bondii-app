import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import type { api } from "@/convex/_generated/api"
import { PersonPhoto } from "@/components/people/PersonPhoto"
import { Badge } from "@/components/ui/badge"
import { formatInCommon } from "@/lib/people"
import { cn } from "@/lib/utils"

export type PersonCard = FunctionReturnType<typeof api.people.list>["page"][number]

const MOST_CHIPS = 3

interface PersonTileProps {
  person: PersonCard
  className?: string
  sizes: string
  /** One or two buttons for the top corners, clear of the face and the name. */
  children?: React.ReactNode
  /** Set on the big cards: the interests you both chose. They come first in the row on top. */
  shared?: string[]
  onOpen?: () => void
}

/** A photo that opens the person's profile, with their name and area over it. */
export function PersonTile({ person, className, sizes, children, shared, onOpen }: PersonTileProps) {
  const chips = shared && [...new Set([...shared, ...person.interests])].slice(0, MOST_CHIPS)
  const inCommon = shared && formatInCommon(shared.length)
  return (
    <div className={cn("relative overflow-hidden rounded-2xl", className)}>
      <Link
        href={`/people/${person.userId}`}
        onClick={onOpen}
        className="absolute inset-0 block outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-brand-gold focus-visible:after:ring-inset"
      >
        <PersonPhoto url={person.photoUrl} alt="" sizes={sizes} />
        <span className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-transparent" />
        <span className="absolute inset-x-4 bottom-4 flex flex-col gap-0.5">
          <span className={cn("truncate font-semibold text-white", shared && "text-h2")}>
            {person.name}, {person.age}
          </span>
          {/* On a narrow phone, what you have in common moves to its own line. */}
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className={cn("truncate text-white/80", shared ? "text-sm" : "text-xs")}>
              {person.area}
            </span>
            {inCommon && <Badge variant="secondary">{inCommon}</Badge>}
          </span>
        </span>
      </Link>
      {chips && (
        <ul
          aria-label={`${person.name}'s interests`}
          className="pointer-events-none absolute inset-x-4 top-4 flex flex-wrap justify-center gap-2"
        >
          {chips.map((interest) => (
            <li key={interest}>
              <Badge variant="secondary">{interest}</Badge>
            </li>
          ))}
        </ul>
      )}
      {children && (
        <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-end *:pointer-events-auto [&>:first-child:not(:last-child)]:mr-auto">
          {children}
        </div>
      )}
    </div>
  )
}
