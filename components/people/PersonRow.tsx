import Link from "next/link"
import { PersonAvatar } from "@/components/people/PersonPhoto"

interface PersonRowProps {
  person: { userId: string; name: string; age: number; area: string; photoUrl: string | null }
}

/** Someone in a list of people, leading to their profile. */
export function PersonRow({ person }: PersonRowProps) {
  return (
    <Link
      href={`/people/${person.userId}`}
      className="-mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-brand-gold"
    >
      <PersonAvatar url={person.photoUrl} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{person.name}, {person.age}</span>
        <span className="truncate text-xs text-muted-foreground">{person.area}</span>
      </span>
    </Link>
  )
}
