"use client"

import { Binoculars, Heart, Home, MessageSquare, UsersRound, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { api } from "@/convex/_generated/api"
import { useMemberQuery } from "@/lib/use-member-query"

const CHATS = "/chats"
const ITEMS: { icon: LucideIcon; label: string; href: string; inside?: string[] }[] = [
  { icon: Home, label: "Home", href: "/dashboard" },
  { icon: Binoculars, label: "Explore", href: "/explore" },
  { icon: UsersRound, label: "Group", href: "/group", inside: ["/communities/", "/outings/"] },
  { icon: Heart, label: "Loved", href: "/loved" },
  { icon: MessageSquare, label: "Chat", href: CHATS },
]

export function BottomNav() {
  const pathname = usePathname()
  const unread = useMemberQuery(api.chats.unreadChats, {}) ?? 0

  return (
    <nav
      aria-label="Main"
      // Closer together on narrow phones, where the full width doesn't fit.
      className="fixed inset-x-0 bottom-safe-6 z-50 mx-auto flex w-fit items-center gap-1 rounded-full border border-white/5 bg-zinc-900/60 p-2 shadow-2xl backdrop-blur-xl min-[400px]:gap-3 min-[400px]:px-4"
    >
      {ITEMS.map(({ icon: Icon, label, href, inside = [] }) => {
        if ([`${href}/`, ...inside].some((start) => `${pathname}/`.startsWith(start))) {
          return (
            <Link
              key={href}
              href={href}
              aria-current="page"
              className="flex items-center gap-2 rounded-full bg-brand-gradient px-4 py-3 text-xs font-bold text-black"
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          )
        }
        const badge = href === CHATS ? unread : 0
        return (
          <Link
            key={href}
            href={href}
            aria-label={badge > 0 ? `${label}, ${badge} unread` : label}
            className="relative p-2.5 text-white/60 transition-colors hover:text-white active:text-white"
          >
            <Icon aria-hidden className="size-6" />
            {badge > 0 && (
              <span
                aria-hidden
                className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-gold px-1 text-xs leading-none font-bold text-black tabular-nums"
              >
                {badge > 9 ? "9+" : badge}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
