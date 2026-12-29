import { CakeSlice, Candy, Coffee, Flower2, type LucideIcon } from "lucide-react"
import type { GiftId } from "@/lib/gifts"

const ICONS: Record<GiftId, LucideIcon> = {
  coffee: Coffee,
  flowers: Flower2,
  chocolates: Candy,
  cake: CakeSlice,
}

export function GiftIcon({ gift, className }: { gift: GiftId; className?: string }) {
  const Icon = ICONS[gift]
  return <Icon aria-hidden className={className} />
}
