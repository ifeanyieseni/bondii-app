"use client"

import { useAuthActions } from "@convex-dev/auth/react"
import { useMutation } from "convex/react"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { PaidThingsLost } from "@/components/profile/PaidThingsLost"
import { DELETE_WORD } from "@/lib/account"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

export function DeleteAccount() {
  const { signOut } = useAuthActions()
  const usesPassword = useMemberQuery(api.accounts.confirmsWithPassword, {}) ?? true
  const remove = useMutation(api.accounts.remove)
  const [isOpen, setIsOpen] = useState(false)
  const [confirmation, setConfirmation] = useState("")
  const { run, isBusy, error, setError } = useBusy()

  const handleDelete = (event: React.FormEvent) => {
    event.preventDefault()
    return run(async () => {
      const result = await remove({ confirmation })
      if (result === "too_many") return setError("Too many tries. Wait a minute, then try again")
      if (result === "wrong") {
        return setError(usesPassword ? "That password isn't right" : `Type ${DELETE_WORD} to confirm`)
      }
      // The account is gone, so signing out only clears this browser. A full page
      // load then leaves nothing of it on screen.
      await signOut().catch(() => {})
      window.location.replace("/login")
    })
  }

  const handleOpenChange = (open: boolean) => {
    if (isBusy) return
    setIsOpen(open)
    setConfirmation("")
    setError(null)
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-semibold">Delete account</h2>
        <p className="text-sm text-muted-foreground">
          This removes your profile, photos, likes, chats and messages for good.
        </p>
      </div>
      <Button type="button" variant="destructive" size="lg" onClick={() => handleOpenChange(true)}>
        Delete my account
      </Button>

      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <AlertDialogContent>
          <form onSubmit={handleDelete} className="flex flex-col gap-6">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This can&apos;t be undone. People you chat with lose those chats too. If someone
                reported you, the team keeps that report.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <PaidThingsLost />
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="delete-confirmation">
                {usesPassword ? "Your password" : `Type ${DELETE_WORD}`}
              </FieldLabel>
              <Input
                id="delete-confirmation"
                type={usesPassword ? "password" : "text"}
                autoComplete={usesPassword ? "current-password" : "off"}
                value={confirmation}
                aria-invalid={!!error}
                onChange={(event) => setConfirmation(event.target.value)}
              />
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" disabled={isBusy}>Cancel</AlertDialogCancel>
              <Button type="submit" variant="destructive" disabled={isBusy || !confirmation}>
                {isBusy ? "Deleting…" : "Delete"}
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
