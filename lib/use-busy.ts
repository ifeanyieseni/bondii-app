import { useState } from "react"
import { errorMessage } from "@/lib/error-message"

/** Runs one action at a time and keeps its error for the screen. True when it worked. */
export function useBusy() {
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>) => {
    setIsBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (problem) {
      setError(errorMessage(problem))
      return false
    } finally {
      setIsBusy(false)
    }
  }

  return { run, isBusy, error, setError }
}
