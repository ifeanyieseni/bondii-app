import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import type { api } from "@/convex/_generated/api"
import { PersonPhoto } from "@/components/people/PersonPhoto"
import { cn } from "@/lib/utils"

export type PersonCard = FunctionReturnType<typeof api.people.list>["page"][number]

interface PersonTileProps {
  person: PersonCard
  className?: string
  sizes: string
  /** One or two buttons for the top corners, clear of the face and the name. */
  children: React.ReactNode
}

/** A photo that opens the person's profile, with their name and area over it. */
export function PersonTile({ person, className, sizes, children }: PersonTileProps) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl", className)}>
      <Link
        href={`/people/${person.userId}`}
        className="absolute inset-0 block outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-brand-gold focus-visible:after:ring-inset"
      >
        <PersonPhoto url={person.photoUrl} alt="" sizes={sizes} />
        <span className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-transparent" />
        <span className="absolute inset-x-4 bottom-4 flex flex-col gap-0.5">
          <span className="truncate font-semibold text-white">
            {person.name}, {person.age}
          </span>
          <span className="truncate text-xs text-white/80">{person.area}</span>
        </span>
      </Link>
      <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-end *:pointer-events-auto [&>:first-child:not(:last-child)]:mr-auto">{children}</div>
    </div>
  )
}
