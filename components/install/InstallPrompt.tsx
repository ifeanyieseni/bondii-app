"use client"

import { InstallDialog } from "@/components/install/InstallDialog"
import { useInstall } from "@/lib/install"
import { useDismissed } from "@/lib/use-dismissed"

const DAYS_BEFORE_ASKING_AGAIN = 14

interface InstallPromptProps {
  /**
   * An iPhone keeps the installed app's login apart from Safari's, and an emailed link opens in
   * Safari. Installing before signing up would break that link, so an iPhone is asked after it.
   */
  isMember?: boolean
}

/** Offers to install by itself, once the browser allows it. The Notifications page has it for later. */
export function InstallPrompt({ isMember = false }: InstallPromptProps) {
  const { canInstall, install, onIPhone } = useInstall()
  const [isDismissed, dismiss] = useDismissed("install", DAYS_BEFORE_ASKING_AGAIN)
  const isOpen = canInstall && (install !== null || (onIPhone && isMember)) && !isDismissed

  return <InstallDialog isOpen={isOpen} onClose={dismiss} />
}
