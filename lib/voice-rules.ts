export const MAX_VOICE_SECONDS = 60
/** Far more than a minute of speech needs, whatever the phone records with. */
const MAX_VOICE_BYTES = 2 * 1024 * 1024

/** What is wrong with a recording, or null when it is fine. */
export function getVoiceError({ type, size, seconds }: { type: string; size: number; seconds: number }) {
  if (!/^audio\/(mp4|webm|ogg)\b/.test(type)) return "That recording can't be used. Try again"
  if (!Number.isInteger(seconds) || seconds < 1 || size === 0) {
    return "That was too short. Record at least one second"
  }
  if (seconds > MAX_VOICE_SECONDS || size > MAX_VOICE_BYTES) return "Keep a voice note under a minute"
  return null
}

/** 72 becomes "1:12". */
export const formatSeconds = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, "0")}`
