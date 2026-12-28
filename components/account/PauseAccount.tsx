"use client"

import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { FieldError } from "@/components/ui/field"
import { useBusy } from "@/lib/use-busy"

function usePause() {
  const setPaused = useMutation(api.accounts.setPaused)
  const { run, isBusy, error } = useBusy()
  return {
    isBusy,
    error,
    pause: () => run(() => setPaused({ isPaused: true })),
    comeBack: () => run(() => setPaused({ isPaused: false })),
  }
}

/** The part of Edit profile where a break starts and ends. */
export function PauseAccount({ isPaused }: { isPaused: boolean }) {
  const { pause, comeBack, isBusy, error } = usePause()
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-semibold">Take a break</h2>
        <p className="text-sm text-muted-foreground">
          {isPaused
            ? "Your account is paused. New people can't find you, and your chats are still there."
            : "New people can't find you while your account is paused. Your chats stay, and the people in them see that you're taking a break."}
        </p>
      </div>
      {error && <FieldError>{error}</FieldError>}
      <Button
        type="button"
        variant={isPaused ? "default" : "outline"}
        size="lg"
        disabled={isBusy}
        onClick={isPaused ? comeBack : pause}
      >
        {isPaused ? "Come back" : "Pause my account"}
      </Button>
    </section>
  )
}

/** Takes the place of new people while you are on a break. */
export function PausedNotice() {
  const { comeBack, isBusy, error } = usePause()
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>You&apos;re taking a break</EmptyTitle>
        <EmptyDescription>
          New people can&apos;t find you, and your chats are still there. Come back to meet people again.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button type="button" disabled={isBusy} onClick={comeBack}>Come back</Button>
        {error && <FieldError>{error}</FieldError>}
      </EmptyContent>
    </Empty>
  )
}
