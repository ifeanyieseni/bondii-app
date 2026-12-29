import { useCallback, useSyncExternalStore } from "react"

const DAY = 24 * 60 * 60 * 1000

/**
 * Whether a moment is still to come. The screen changes when it passes, also when the phone was
 * asleep. A live query can't do this: it doesn't run again just because time went by.
 */
export function useIsBefore(time: number) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const wait = () => {
        clearTimeout(timer)
        const left = time - Date.now()
        // A timer can't be set for more than 24 days, so this looks again each day.
        if (left > 0) timer = setTimeout(check, Math.min(left, DAY))
      }
      const check = () => {
        onChange()
        wait()
      }
      wait()
      document.addEventListener("visibilitychange", check)
      return () => {
        clearTimeout(timer)
        document.removeEventListener("visibilitychange", check)
      }
    },
    [time]
  )
  return useSyncExternalStore(subscribe, () => Date.now() < time, () => true)
}
