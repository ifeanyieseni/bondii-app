"use client"

import { useMutation } from "convex/react"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { REPORT_REASONS } from "@/lib/chat-rules"
import { useBusy } from "@/lib/use-busy"

interface CloseAccountDialogProps {
  userId: Id<"users">
  name: string
  /** Marked as done when the account closes. */
  reportId?: Id<"reports">
}

/** The button, and the question it asks first. */
export function CloseAccountDialog({ userId, name, reportId }: CloseAccountDialogProps) {
  const closeAccount = useMutation(api.team.closeAccount)
  const [isOpen, setIsOpen] = useState(false)
  const [reason, setReason] = useState("")
  const { run, isBusy, error, setError } = useBusy()

  const handleOpenChange = (open: boolean) => {
    if (isBusy) return
    setIsOpen(open)
    setReason("")
    setError(null)
  }

  const handleClose = async () => {
    if (await run(() => closeAccount({ userId, reason, reportId }))) setIsOpen(false)
  }

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => handleOpenChange(true)}>
        Close account
      </Button>
      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close {name}&apos;s account?</AlertDialogTitle>
            <AlertDialogDescription>
              They lose access straight away and nobody sees their profile. You can reopen it later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor={`close-${userId}`}>Reason</FieldLabel>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger id={`close-${userId}`} className="w-full">
                <SelectValue placeholder="Choose a reason" />
              </SelectTrigger>
              <SelectContent>
                {REPORT_REASONS.map(({ id, label }) => (
                  <SelectItem key={id} value={id}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {error && <FieldError>{error}</FieldError>}
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel type="button" disabled={isBusy}>Cancel</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={isBusy || !reason} onClick={handleClose}>
              {isBusy ? "Closing…" : "Close account"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
