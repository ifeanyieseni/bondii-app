// AAC first, because every phone can play it. WebM is for browsers that can't record AAC.
const TYPES = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/webm"]
const BITS_PER_SECOND = 32_000 // Clear speech, and about 240 KB a minute

export interface Recording {
  /** How long it is so far. */
  seconds: () => number
  /** It no longer listens. */
  isStopped: () => boolean
  /** Stops listening. What was said is kept until finish or cancel. */
  stop: () => void
  /** Stops, and gives the recording. Can be asked for again if sending failed. */
  finish: () => Promise<{ file: Blob; seconds: number }>
}

/** Turns the microphone on. It goes off again as soon as the recording stops. */
export async function startRecording(): Promise<Recording> {
  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices) {
    throw new DOMException("Recording is missing", "NotSupportedError")
  }
  const microphone = await navigator.mediaDevices.getUserMedia({ audio: true })
  const turnOff = () => microphone.getTracks().forEach((track) => track.stop())
  try {
    const recorder = new MediaRecorder(microphone, {
      mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
      audioBitsPerSecond: BITS_PER_SECOND,
    })
    const parts: Blob[] = []
    const startedAt = Date.now()
    let stoppedAt: number | null = null
    recorder.addEventListener("dataavailable", ({ data }) => parts.push(data))
    const stopped = new Promise<void>((resolve) => {
      // Also when the phone takes the microphone away, for a call for example.
      recorder.addEventListener("stop", () => {
        stoppedAt ??= Date.now()
        turnOff()
        resolve()
      })
    })
    recorder.start()

    const seconds = () => ((stoppedAt ?? Date.now()) - startedAt) / 1000
    const stop = () => {
      if (recorder.state !== "inactive") recorder.stop()
    }
    return {
      seconds,
      isStopped: () => stoppedAt !== null,
      stop,
      finish: async () => {
        stop()
        await stopped
        return { file: new Blob(parts, { type: recorder.mimeType }), seconds: Math.round(seconds()) }
      },
    }
  } catch (problem) {
    turnOff()
    throw problem
  }
}

export function recordingErrorMessage(problem: unknown) {
  const name = problem instanceof DOMException ? problem.name : ""
  if (name === "NotAllowedError") {
    return "Bondii can't use your microphone. Allow it in your browser's settings, then try again"
  }
  if (name === "NotFoundError") return "We couldn't find a microphone on this device"
  if (name === "NotSupportedError") return "This browser can't record voice notes"
  console.error(problem)
  return "The microphone didn't start. Close other apps that use it, then try again"
}
