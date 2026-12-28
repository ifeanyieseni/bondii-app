"use client"

import { Pause, Play } from "lucide-react"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { formatSeconds } from "@/lib/voice-rules"

export interface Voice {
  url: string | null
  seconds: number
}

/** Stops the others, so two voices never talk at once. */
function pauseOthers(audio: HTMLAudioElement) {
  for (const other of document.querySelectorAll<HTMLAudioElement>("audio[data-voice]")) {
    if (other !== audio) other.pause()
  }
}

export function VoiceNote({ voice: { url, seconds } }: { voice: Voice }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playedFor, setPlayedFor] = useState(0)
  const [hasFailed, setHasFailed] = useState(false)

  if (url === null) return <span>This voice note is gone</span>

  const handleToggle = () => {
    const player = audio.current!
    if (isPlaying) return player.pause()
    setHasFailed(false)
    pauseOthers(player)
    if (player.error) player.load() // Otherwise a second try would never reach the internet.
    player.play().catch((problem: DOMException) => {
      // Pausing before it has started isn't a fault.
      if (problem.name !== "AbortError") setHasFailed(true)
    })
  }

  return (
    <span className="flex flex-col gap-1">
      <span className="flex w-48 max-w-full items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={`${isPlaying ? "Pause" : "Play"} voice note, ${seconds} ${seconds === 1 ? "second" : "seconds"}`}
          onClick={handleToggle}
        >
          {isPlaying ? <Pause /> : <Play />}
        </Button>
        <Progress
          aria-hidden
          className="min-w-0 flex-1 bg-background/60"
          value={Math.min(100, (playedFor / seconds) * 100)}
        />
        <span className="text-xs tabular-nums">
          {formatSeconds(playedFor > 0 ? Math.min(playedFor, seconds) : seconds)}
        </span>
      </span>
      {hasFailed && (
        <span role="alert" className="text-xs">
          This didn&apos;t play. Check your connection and try again
        </span>
      )}
      <audio
        ref={audio}
        data-voice
        src={url}
        preload="none"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(event) => setPlayedFor(event.currentTarget.currentTime)}
        onEnded={() => {
          setIsPlaying(false)
          setPlayedFor(0)
        }}
      />
    </span>
  )
}
