"use client"

import { useAuthActions } from "@convex-dev/auth/react"
import { useQuery } from "convex/react"
import { Ban, Bell, LifeBuoy, LogOut, Pencil, ShieldCheck, Sparkles, User, UsersRound, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import { PersonAvatar } from "@/components/people/PersonPhoto"
import { Badge } from "@/components/ui/badge"
import {
  Popup,
  PopupBody,
  PopupClose,
  PopupContent,
  PopupDescription,
  PopupHeader,
  PopupTitle,
  PopupTrigger,
} from "@/components/popup/Popup"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export function DashboardSidebar() {
  const router = useRouter()
  const user = useQuery(api.users.me)
  const { signOut } = useAuthActions()
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleSignOut = async () => {
    setIsSigningOut(true)
    try {
      await signOut()
    } finally {
      router.replace("/login")
    }
  }

  const queue = useQuery(api.team.waiting, user?.isTeam ? {} : "skip")
  const waiting = queue ? queue.photos + queue.hangouts + queue.reports + queue.help : 0
  const replies = useQuery(api.help.unread, user?.name ? {} : "skip") ?? 0
  const news = useQuery(api.news.unread, user?.name && !user.isClosed ? {} : "skip") ?? 0
  const hasNews = waiting + replies + news > 0
  const links: { icon: LucideIcon; label: string; href: string; count?: number }[] = [
    { icon: User, label: "My profile", href: user ? `/people/${user.userId}` : "/dashboard" },
    { icon: Pencil, label: "Edit profile", href: "/profile" },
    { icon: Sparkles, label: "Premium", href: "/premium" },
    { icon: Bell, label: "Notifications", href: "/notifications", count: news },
    { icon: Ban, label: "Blocked people", href: "/blocked" },
    { icon: LifeBuoy, label: "Get help", href: "/help", count: replies },
    { icon: ShieldCheck, label: "Community guidelines", href: "/guidelines" },
    ...(user?.isTeam ? [{ icon: UsersRound, label: "Team page", href: "/team", count: waiting }] : []),
  ]

  const photo = <PersonAvatar url={user?.photoUrl ?? null} isPrivate={!user?.isPhotoApproved} />

  return (
    <Popup wide="side">
      <PopupTrigger>
        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          aria-label={hasNews ? "Open menu, something is waiting" : "Open menu"}
          className="relative"
        >
          {user === undefined ? <Skeleton className="size-10 rounded-full" /> : photo}
          {hasNews && (
            <span aria-hidden className="absolute top-0 right-0 size-3 rounded-full bg-brand-orange ring-2 ring-background" />
          )}
        </Button>
      </PopupTrigger>
      <PopupContent>
        <PopupHeader>
          <div className="flex min-w-0 items-center gap-3">
            {photo}
            <PopupTitle className="truncate">{user?.name ?? "Your profile"}</PopupTitle>
          </div>
          <PopupDescription className="sr-only">Your profile, safety and sign out</PopupDescription>
        </PopupHeader>
        <PopupBody>
          <nav aria-label="Account" className="flex flex-col gap-1">
            {links.map(({ icon: Icon, label, href, count = 0 }) => (
              <PopupClose key={label}>
                <Button asChild variant="ghost" size="lg" className="justify-start">
                  <Link href={href}>
                    <Icon aria-hidden />
                    {label}
                    {count > 0 && <Badge className="ml-auto tabular-nums">{count}</Badge>}
                  </Link>
                </Button>
              </PopupClose>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="justify-start"
              onClick={handleSignOut}
              disabled={isSigningOut}
            >
              <LogOut aria-hidden />
              {isSigningOut ? "Signing out…" : "Sign out"}
            </Button>
          </nav>
        </PopupBody>
      </PopupContent>
    </Popup>
  )
}
