"use client"

import { InstallDialog } from "@/components/install/InstallDialog"
import { useInstall } from "@/lib/install"
import { useDismissed } from "@/lib/use-dismissed"

const DAYS_BEFORE_ASKING_AGAIN = 14

/** Offers to install by itself, once the browser allows it. The Notifications page has it for later. */
export function InstallPrompt() {
  const { canInstall, install, onIPhone } = useInstall()
  const [isDismissed, dismiss] = useDismissed("install", DAYS_BEFORE_ASKING_AGAIN)
  const isOpen = canInstall && (install !== null || onIPhone) && !isDismissed

  return <InstallDialog isOpen={isOpen} onClose={dismiss} />
}
