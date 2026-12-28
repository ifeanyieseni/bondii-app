import { CalendarHeart, Users } from "lucide-react"
import { PersonAvatar } from "@/components/people/PersonPhoto"

interface RoomAvatarProps {
  room: { kind: "community" | "hangout" | "direct"; photoUrl: string | null }
}

export function RoomAvatar({ room }: RoomAvatarProps) {
  if (room.kind === "direct") return <PersonAvatar url={room.photoUrl} className="size-12" />
  const Icon = room.kind === "hangout" ? CalendarHeart : Users
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-brand-gold">
      <Icon aria-hidden className="size-5" />
    </span>
  )
}
