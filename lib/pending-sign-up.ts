import { useSyncExternalStore } from "react"

const KEY = "bondii-waiting-for-code"
const LIFETIME = 15 * 60 * 1000 // As long as the code works
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Only ever read in the browser, and the answer changes once.
function read() {
  const [sentAt, email] = (localStorage.getItem(KEY) ?? "").split(" ")
  return email && Date.now() - Number(sentAt) < LIFETIME ? email : null
}

/**
 * The address that a code was just sent to. Kept on the device, because a phone may
 * reload Bondii while someone is in their email app looking for the code.
 */
export function usePendingSignUp() {
  const email = useSyncExternalStore(subscribe, read, () => null)
  const setEmail = (next: string | null) => {
    if (next === null) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, `${Date.now()} ${next}`)
    listeners.forEach((listener) => listener())
  }
  return [email, setEmail] as const
}
