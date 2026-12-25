import { Users } from "lucide-react"
import { PersonAvatar } from "@/components/people/PersonPhoto"

interface RoomAvatarProps {
  room: { kind: "community" | "direct"; photoUrl: string | null }
}

export function RoomAvatar({ room }: RoomAvatarProps) {
  if (room.kind === "direct") return <PersonAvatar url={room.photoUrl} className="size-12" />
  return (
    <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-brand-gold">
      <Users aria-hidden className="size-5" />
    </span>
  )
}
