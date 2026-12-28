import { CalendarHeart, Users } from "lucide-react"
import { PersonAvatar } from "@/components/people/PersonPhoto"

interface RoomAvatarProps {
  room: { kind: "community" | "hangout" | "direct"; photoUrl: string | null; isOnline: boolean }
}

export function RoomAvatar({ room }: RoomAvatarProps) {
  if (room.kind === "direct") {
    return (
      <span className="relative shrink-0">
        <PersonAvatar url={room.photoUrl} className="size-12" />
        {room.isOnline && (
          <span
            aria-hidden
            className="absolute right-0 bottom-0 size-3 rounded-full bg-success ring-2 ring-background"
          />
        )}
      </span>
    )
  }
  const Icon = room.kind === "hangout" ? CalendarHeart : Users
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-brand-gold">
      <Icon aria-hidden className="size-5" />
    </span>
  )
}
