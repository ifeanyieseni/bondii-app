import { useSyncExternalStore } from "react"

/** Chrome's own "install this app" question, kept until someone presses our button. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>
}

let waiting: InstallEvent | null = null
const listeners = new Set<() => void>()
const change = (event: InstallEvent | null) => {
  waiting = event
  listeners.forEach((listener) => listener())
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault() // Ours asks instead.
    change(event as InstallEvent)
  })
  window.addEventListener("appinstalled", () => change(null))
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const never = () => () => {}

export const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  ("standalone" in navigator && navigator.standalone === true) // iPhone

export const isIPhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // An iPad says it is a Mac, but a Mac has no touch screen.
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** How this device can put Bondii on its home screen. The server doesn't know, so it says no. */
export function useInstall() {
  const event = useSyncExternalStore(subscribe, () => waiting, () => null)
  const canInstall = useSyncExternalStore(never, () => !isInstalled(), () => false)
  const onIPhone = useSyncExternalStore(never, isIPhone, () => false)
  const isPhone = useSyncExternalStore(
    never,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false
  )
  const install =
    event &&
    (async () => {
      await event.prompt()
      change(null) // It can only be asked once.
    })
  return { canInstall, onIPhone, isPhone, install }
}
