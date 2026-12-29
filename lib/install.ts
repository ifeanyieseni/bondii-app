import { useSyncExternalStore } from "react"

/** Chrome's own "install this app" question, kept until someone presses our button. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>
}

// Chrome only offers to install after a tap and about 30 seconds on the page.
const TIME_TO_OFFER = 40_000

let waiting: InstallEvent | null = null
let hasNoOffer = false
const listeners = new Set<() => void>()
const tellAll = () => listeners.forEach((listener) => listener())
const change = (event: InstallEvent | null) => {
  waiting = event
  tellAll()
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

/** Whether Bondii is on this phone already, while someone looks at it in the browser. */
async function isOnThisPhone() {
  const { getInstalledRelatedApps } = navigator as { getInstalledRelatedApps?: () => Promise<unknown[]> }
  try {
    return ((await getInstalledRelatedApps?.call(navigator)) ?? []).length > 0
  } catch {
    return false // It can't tell.
  }
}

/** Some phone browsers never offer to install, so after a while we explain how to do it by hand. */
async function noticeNoOffer() {
  if (waiting !== null || (await isOnThisPhone())) return
  hasNoOffer = true
  tellAll()
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault() // Ours asks instead.
    change(event as InstallEvent)
  })
  window.addEventListener("appinstalled", () => {
    hasNoOffer = false
    change(null)
  })
  if (/Android|Mobile/.test(navigator.userAgent) && !isIPhone() && !isInstalled()) {
    setTimeout(noticeNoOffer, "onbeforeinstallprompt" in window ? TIME_TO_OFFER : 0)
  }
}

/** How this device can put Bondii on its home screen. The server doesn't know, so it says no. */
export function useInstall() {
  const event = useSyncExternalStore(subscribe, () => waiting, () => null)
  const needsSteps = useSyncExternalStore(subscribe, () => hasNoOffer || isIPhone(), () => false)
  const canInstall = useSyncExternalStore(never, () => !isInstalled(), () => false)
  const onIPhone = useSyncExternalStore(never, isIPhone, () => false)
  const install =
    event &&
    (async () => {
      await event.prompt()
      change(null) // It can only be asked once.
    })
  return { canInstall, onIPhone, needsSteps, install }
}
