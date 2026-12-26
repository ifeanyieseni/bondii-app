import { useSyncExternalStore } from "react"

const DAY = 24 * 60 * 60 * 1000
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Remembers "Not now" on this device, for a number of days. */
export function useDismissed(name: string, days: number) {
  const key = `bondii-dismissed-${name}`
  const isDismissed = useSyncExternalStore(
    subscribe,
    // Only ever read in the browser, and the answer changes once in days.
    () => Date.now() - Number(localStorage.getItem(key)) < days * DAY,
    () => true // The server can't know, so it shows nothing.
  )
  const dismiss = () => {
    localStorage.setItem(key, String(Date.now()))
    listeners.forEach((listener) => listener())
  }
  return [isDismissed, dismiss] as const
}
