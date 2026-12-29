import { useSyncExternalStore } from "react"

const MINUTE = 60 * 1000
// Each lasts as long as its code works.
const FLOWS = {
  signUp: { key: "bondii-waiting-for-code", lifetime: 15 * MINUTE },
  reset: { key: "bondii-waiting-for-reset-code", lifetime: 10 * MINUTE },
}

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Only ever read in the browser, and the answer changes once.
function read(flow: keyof typeof FLOWS) {
  const { key, lifetime } = FLOWS[flow]
  const [sentAt, email] = (localStorage.getItem(key) ?? "").split(" ")
  return email && Date.now() - Number(sentAt) < lifetime ? email : null
}

/**
 * The address that a code was just sent to. Kept on the device, because a phone may
 * reload Bondii while someone is in their email app looking for the code.
 */
export function usePendingCode(flow: keyof typeof FLOWS) {
  const email = useSyncExternalStore(subscribe, () => read(flow), () => null)
  const setEmail = (next: string | null) => {
    if (next === null) localStorage.removeItem(FLOWS[flow].key)
    else localStorage.setItem(FLOWS[flow].key, `${Date.now()} ${next}`)
    listeners.forEach((listener) => listener())
  }
  return [email, setEmail] as const
}
