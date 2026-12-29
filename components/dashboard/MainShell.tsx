"use client"

import { usePathname } from "next/navigation"
import { BottomNav } from "@/components/dashboard/BottomNav"
import { InstallPrompt } from "@/components/install/InstallPrompt"
import { ChoiceProvider } from "@/components/people/ChoiceProvider"
import { usePushSetup } from "@/lib/push"
import { useOnline } from "@/lib/use-online"

/** These have their own buttons along the bottom edge. */
const WITHOUT_NAV = ["/chats/", "/people/"]

export function MainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  usePushSetup()
  useOnline()
  const hasNav = !WITHOUT_NAV.some((start) => pathname.startsWith(start))

  return (
    <div className="relative min-h-svh bg-black text-white">
      <ChoiceProvider>
        <div className="mx-auto w-full max-w-md">{children}</div>
      </ChoiceProvider>
      {hasNav && <BottomNav />}
      {/* Only on Home, because it can come up late and mustn't cover a payment or a form. */}
      {pathname === "/dashboard" && <InstallPrompt />}
    </div>
  )
}
