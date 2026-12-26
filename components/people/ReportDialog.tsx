"use client"

import { useMutation } from "convex/react"
import { useId, useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupDescription,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from "@/components/popup/Popup"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { MAX_REPORT_DETAILS, REPORT_REASONS, type ReportReason } from "@/lib/chat-rules"
import { useBusy } from "@/lib/use-busy"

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
  const [isSent, setIsSent] = useState(false)
  const { run, isBusy, error, setError } = useBusy()

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (reason === "") return setError("Choose a reason")
    setIsSent(await run(() => sendReport({ userId: person.userId, messageId, reason, details })))
  }

  if (isSent) {
    return (
      <Popup open onOpenChange={onClose}>
        <PopupContent>
          <PopupHeader>
            <PopupTitle>Thank you, we have your report</PopupTitle>
            <PopupDescription>
              {person.name} won&apos;t be told. You can also block them, so you stop seeing each
              other. If you are in danger, call 112.
            </PopupDescription>
          </PopupHeader>
          <PopupFooter>
            <Button type="button" onClick={onClose}>Done</Button>
          </PopupFooter>
        </PopupContent>
      </Popup>
    )
  }

  return (
    <Popup open onOpenChange={onClose}>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>
            {messageId ? `Report ${person.name}'s message` : `Report ${person.name}`}
          </PopupTitle>
          <PopupDescription>Only the Bondii team sees this.</PopupDescription>
        </PopupHeader>
        <PopupBody>
          <form id={`${id}-form`} onSubmit={handleSubmit} className="flex flex-col gap-6">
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
          </form>
        </PopupBody>
        <PopupFooter>
          <Button type="submit" form={`${id}-form`} disabled={isBusy}>
            {isBusy ? "Sending…" : "Send report"}
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
