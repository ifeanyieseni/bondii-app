"use client"

import { useState } from "react"
import { InstallDialog } from "@/components/install/InstallDialog"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { FieldError } from "@/components/ui/field"
import { usePush } from "@/lib/push"
import { useBusy } from "@/lib/use-busy"
import { useDismissed } from "@/lib/use-dismissed"

const DAYS_BEFORE_ASKING_AGAIN = 30

/** Offers notifications above the chats. The menu has them for later. */
export function NotificationPrompt() {
  const { state, turnOn } = usePush()
  const { run, isBusy, error } = useBusy()
  const [isDismissed, dismiss] = useDismissed("notifications", DAYS_BEFORE_ASKING_AGAIN)
  const [isInstallOpen, setIsInstallOpen] = useState(false)

  if (isDismissed || (state !== "off" && state !== "install")) return null

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Know when someone writes</CardTitle>
        <CardDescription>
          {state === "off"
            ? "Get a notification for new messages, likes and matches."
            : "Add Bondii to your home screen to get notifications."}
        </CardDescription>
      </CardHeader>
      <CardFooter className="flex-wrap gap-2">
        {state === "off" ? (
          <Button type="button" disabled={isBusy} onClick={() => run(turnOn)}>
            {isBusy ? "Turning on…" : "Turn on"}
          </Button>
        ) : (
          <Button type="button" onClick={() => setIsInstallOpen(true)}>Show me how</Button>
        )}
        <Button type="button" variant="ghost" onClick={dismiss}>Not now</Button>
        {error && <FieldError>{error}</FieldError>}
      </CardFooter>
      <InstallDialog isOpen={isInstallOpen} onClose={() => setIsInstallOpen(false)} />
    </Card>
  )
}
