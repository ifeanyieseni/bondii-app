"use client"

import { useAuthActions } from "@convex-dev/auth/react"
import { useQuery } from "convex/react"
import { Ban, Bell, LogOut, Menu, Pencil, ShieldCheck, User, UsersRound, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import { PersonAvatar } from "@/components/people/PersonPhoto"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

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
  const waiting = queue ? queue.photos + queue.reports : 0
  const links: { icon: LucideIcon; label: string; href: string; count?: number }[] = [
    { icon: User, label: "My profile", href: user ? `/people/${user.userId}` : "/dashboard" },
    { icon: Pencil, label: "Edit profile", href: "/profile" },
    { icon: Bell, label: "Notifications", href: "/notifications" },
    { icon: Ban, label: "Blocked people", href: "/blocked" },
    { icon: ShieldCheck, label: "Community guidelines", href: "/guidelines" },
    ...(user?.isTeam ? [{ icon: UsersRound, label: "Team page", href: "/team", count: waiting }] : []),
  ]

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="secondary" size="icon-lg" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <div className="flex min-w-0 items-center gap-3">
            <PersonAvatar url={user?.photoUrl ?? null} />
            <SheetTitle className="truncate">{user?.name ?? "Your profile"}</SheetTitle>
          </div>
          <SheetDescription className="sr-only">Your profile, safety and sign out</SheetDescription>
        </SheetHeader>
        <nav aria-label="Account" className="flex flex-col gap-1 px-3">
          {links.map(({ icon: Icon, label, href, count = 0 }) => (
            <Button asChild key={label} variant="ghost" size="lg" className="justify-start">
              <SheetClose asChild>
                <Link href={href}>
                  <Icon aria-hidden />
                  {label}
                  {count > 0 && <Badge className="ml-auto tabular-nums">{count}</Badge>}
                </Link>
              </SheetClose>
            </Button>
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
      </SheetContent>
    </Sheet>
  )
}
