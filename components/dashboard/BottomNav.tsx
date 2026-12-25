"use client"

import { Home, Binoculars, CalendarDays, Heart, MessageSquare } from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { api } from "@/convex/_generated/api"
import { useMemberQuery } from "@/lib/use-member-query"

export function BottomNav() {
  const pathname = usePathname()
  const unread = useMemberQuery(api.chats.unreadChats, {}) ?? 0

  const navItems = [
    { icon: Home, label: "Home", href: "/dashboard" },
    { icon: Binoculars, label: "Explore", href: "/explore" },
    { icon: CalendarDays, label: "Outings", href: "/outings" },
    { icon: Heart, label: "Loved", href: "/loved" },
    { icon: MessageSquare, label: "Chat", href: "/chats" },
  ]

  return (
    <nav aria-label="Main" className="fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-3 bg-zinc-900/60 backdrop-blur-xl rounded-[32px] flex items-center gap-3 z-50 border border-white/5 shadow-2xl">
      {navItems.map((item, index) => {
        const Icon = item.icon
        const badge = item.href === "/chats" ? unread : 0
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`)

        if (isActive) {
          return (
            <Link
              key={index}
              href={item.href}
              className="flex items-center gap-2 px-5 py-2.5 bg-brand-gradient rounded-full"
              aria-current="page"
            >
              <Icon aria-hidden className={cn("w-5 h-5 text-black", item.icon !== CalendarDays && "fill-black")} />
              <span className="text-xs font-bold text-black">{item.label}</span>
            </Link>
          )
        }
        return (
          <Link
            key={index}
            href={item.href}
            aria-label={badge > 0 ? `${item.label}, ${badge} unread` : item.label}
            className="relative p-3 text-white/60 hover:text-white transition-colors"
          >
            <Icon aria-hidden className="w-6 h-6" />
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
