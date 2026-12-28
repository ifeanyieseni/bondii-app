"use client"

import { useMutation } from "convex/react"
import { SendHorizontal, Trash2 } from "lucide-react"
import { useEffect, useEffectEvent, useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Progress } from "@/components/ui/progress"
import { recordingErrorMessage, startRecording, type Recording } from "@/lib/record-voice"
import { useBusy } from "@/lib/use-busy"
import { formatSeconds, getVoiceError, MAX_VOICE_SECONDS } from "@/lib/voice-rules"

interface VoiceRecorderProps {
  roomId: Id<"rooms">
  /** Sent, thrown away, or it couldn't start, with the reason why. */
  onDone: (problem?: string) => void
}

/** Takes the place of the message box, and listens from the moment it shows. */
export function VoiceRecorder({ roomId, onDone }: VoiceRecorderProps) {
  const createUploadUrl = useMutation(api.voice.createUploadUrl)
  const send = useMutation(api.voice.send)
  const [recording, setRecording] = useState<Recording | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [isStopped, setIsStopped] = useState(false)
  const { run, isBusy, error } = useBusy()
  const handleProblem = useEffectEvent((problem: unknown) => onDone(recordingErrorMessage(problem)))

  useEffect(() => {
    let isGone = false
    let started: Recording | undefined
    startRecording().then(
      (next) => {
        // They left while the phone was still asking for permission.
        if (isGone) return next.stop()
        started = next
        setRecording(next)
      },
      (problem) => !isGone && handleProblem(problem)
    )
    return () => {
      isGone = true
      started?.stop()
    }
  }, [])

  useEffect(() => {
    if (recording === null) return
    const update = () => {
      if (recording.seconds() >= MAX_VOICE_SECONDS) recording.stop()
      setSeconds(Math.min(recording.seconds(), MAX_VOICE_SECONDS))
      setIsStopped(recording.isStopped())
    }
    // Never listens while Bondii is off screen.
    const handleHidden = () => document.visibilityState === "hidden" && recording.stop()
    const timer = setInterval(update, 250)
    document.addEventListener("visibilitychange", handleHidden)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", handleHidden)
    }
  }, [recording])

  const handleSend = async () => {
    if (recording === null) return
    const { file, seconds } = await recording.finish()
    const length = Math.min(seconds, MAX_VOICE_SECONDS)
    const problem = getVoiceError({ type: file.type, size: file.size, seconds: length })
    if (problem) return onDone(problem)
    const isSent = await run(async () => {
      const response = await fetch(await createUploadUrl({ roomId }), {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      })
      if (!response.ok) throw new Error(`Voice upload failed: ${response.status}`)
      const { storageId } = (await response.json()) as { storageId: Id<"_storage"> }
      await send({ roomId, storageId, seconds: length })
    })
    if (isSent) onDone()
  }

  const status = isBusy
    ? "Sending…"
    : recording === null
      ? "Starting…"
      : isStopped
        ? "Ready to send"
        : "Recording"
  return (
    <div className="flex flex-col gap-2">
      {error && <FieldError>{error}</FieldError>}
      <div role="group" aria-label="Voice note" className="flex items-center gap-3">
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          aria-label="Throw away"
          disabled={isBusy}
          onClick={() => onDone()}
        >
          <Trash2 />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Progress aria-label="Time used" value={(seconds / MAX_VOICE_SECONDS) * 100} />
          <span className="flex justify-between gap-2 text-xs text-muted-foreground">
            <span role="status">{status}</span>
            <span className="tabular-nums">
              {formatSeconds(seconds)} / {formatSeconds(MAX_VOICE_SECONDS)}
            </span>
          </span>
        </div>
        <Button
          type="button"
          size="icon-lg"
          aria-label="Send voice note"
          disabled={recording === null || isBusy}
          onClick={handleSend}
        >
          <SendHorizontal />
        </Button>
      </div>
    </div>
  )
}
