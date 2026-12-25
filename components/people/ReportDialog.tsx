"use client"

import { useMutation } from "convex/react"
import { useId, useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldError } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { MAX_REPORT_DETAILS, REPORT_REASONS, type ReportReason } from "@/lib/chat-rules"
import { errorMessage } from "@/lib/error-message"

interface ReportDialogProps {
  person: { userId: Id<"users">; name: string }
  messageId?: Id<"messages">
  onClose: () => void
}

export function ReportDialog({ person, messageId, onClose }: ReportDialogProps) {
  const id = useId()
  const sendReport = useMutation(api.safety.report)
  const [reason, setReason] = useState<ReportReason | "">("")
  const [details, setDetails] = useState("")
  const [status, setStatus] = useState<"open" | "sending" | "sent">("open")
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (reason === "") return setError("Choose a reason")
    setStatus("sending")
    setError(null)
    try {
      await sendReport({ userId: person.userId, messageId, reason, details })
      setStatus("sent")
    } catch (problem) {
      setError(errorMessage(problem))
      setStatus("open")
    }
  }

  if (status === "sent") {
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thank you, we have your report</DialogTitle>
            <DialogDescription>
              {person.name} won&apos;t be told. You can also block them, so you stop seeing each
              other. If you are in danger, call 112.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={onClose}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>
              {messageId ? `Report ${person.name}'s message` : `Report ${person.name}`}
            </DialogTitle>
            <DialogDescription>Only the Bondii team sees this.</DialogDescription>
          </DialogHeader>
          <RadioGroup
            aria-label="Reason"
            value={reason}
            onValueChange={(value) => setReason(value as ReportReason)}
          >
            {REPORT_REASONS.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                <RadioGroupItem id={`${id}-${item.id}`} value={item.id} />
                <Label htmlFor={`${id}-${item.id}`}>{item.label}</Label>
              </div>
            ))}
          </RadioGroup>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-details`}>What happened? (optional)</Label>
            <Textarea
              id={`${id}-details`}
              value={details}
              maxLength={MAX_REPORT_DETAILS}
              onChange={(event) => setDetails(event.target.value)}
            />
          </div>
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter>
            <Button type="submit" disabled={status === "sending"}>
              {status === "sending" ? "Sending…" : "Send report"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
