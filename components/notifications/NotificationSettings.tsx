"use client"

import { useState } from "react"
import { InstallDialog } from "@/components/install/InstallDialog"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstall } from "@/lib/install"
import { usePush, type PushState } from "@/lib/push"
import { useBusy } from "@/lib/use-busy"

const TEXT: Record<Exclude<PushState, "loading">, string> = {
  on: "On for this device. You hear about private messages, the first new one in a group, likes, matches, and news about your hangouts.",
  off: "Off for this device. Turn them on to hear about messages, likes and hangouts when Bondii is closed.",
  blocked:
    "Blocked for this device. Allow notifications for Bondii in your phone or browser settings, then come back here.",
  install: "An iPhone only allows notifications for apps on the home screen. Add Bondii first.",
  unavailable: "This browser can't show notifications.",
}

export function NotificationSettings() {
  const { state, turnOn, turnOff, test } = usePush()
  const { run, isBusy, error } = useBusy()
  const [isTested, setIsTested] = useState(false)
  const { canInstall } = useInstall()
  const [isInstallOpen, setIsInstallOpen] = useState(false)

  if (state === "loading") {
    return (
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">Checking notifications</span>
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-semibold">Messages, likes and hangouts</h2>
          <p role="status" className="text-sm text-muted-foreground">{TEXT[state]}</p>
        </div>
        {state === "off" && (
          <Button type="button" size="lg" disabled={isBusy} onClick={() => run(turnOn)}>
            {isBusy ? "Turning on…" : "Turn on notifications"}
          </Button>
        )}
        {state === "on" && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={async () => setIsTested(await run(test))}
            >
              Send a test
            </Button>
            <Button type="button" variant="ghost" disabled={isBusy} onClick={() => run(turnOff)}>
              Turn off
            </Button>
          </div>
        )}
        {state === "on" && isTested && !error && (
          <p role="status" className="text-sm">
            Sent. If nothing shows in a few seconds, check your phone&apos;s notification settings.
          </p>
        )}
        {error && <FieldError>{error}</FieldError>}
      </section>

      {canInstall && (
        <>
          <Separator />
          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-sm font-semibold">Install Bondii</h2>
              <p className="text-sm text-muted-foreground">
                It gets its own icon and opens like any other app.
              </p>
            </div>
            <Button type="button" variant="outline" size="lg" onClick={() => setIsInstallOpen(true)}>
              Install
            </Button>
            <InstallDialog isOpen={isInstallOpen} onClose={() => setIsInstallOpen(false)} />
          </section>
        </>
      )}
    </div>
  )
}
