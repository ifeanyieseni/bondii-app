"use client"

import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { useBusy } from "@/lib/use-busy"

export function ShowOnline({ isShown }: { isShown: boolean }) {
  const setShown = useMutation(api.online.setShown)
  const { run, isBusy, error } = useBusy()
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor="show-online">Show when I&apos;m online</FieldLabel>
        <FieldDescription>
          Only people who like you back can see it. Everyone else never does.
        </FieldDescription>
        {error && <FieldError>{error}</FieldError>}
      </FieldContent>
      <Switch
        id="show-online"
        checked={isShown}
        disabled={isBusy}
        onCheckedChange={(next) => run(() => setShown({ isShown: next }))}
      />
    </Field>
  )
}
