"use client"

import { useMutation } from "convex/react"
import { useEffect, useSyncExternalStore } from "react"
import { api } from "@/convex/_generated/api"
import { isInstalled, isIPhone } from "@/lib/install"
import { useMemberQuery } from "@/lib/use-member-query"

export type PushState =
  | "loading"
  | "unavailable" // This browser can't, or the keys aren't set up
  | "install" // An iPhone only allows it from the home screen
  | "blocked"
  | "off"
  | "on"

const registerWorker = () =>
  navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })

const keysOf = (subscription: PushSubscription) => {
  const { endpoint, keys } = subscription.toJSON()
  return { endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth }
}

const findSubscription = async () => {
  const worker = await navigator.serviceWorker.getRegistration("/")
  return (await worker?.pushManager.getSubscription()) ?? null
}

async function findState(): Promise<PushState> {
  const isSupported =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
  if (!isSupported) return isIPhone() && !isInstalled() ? "install" : "unavailable"
  if (Notification.permission === "denied") return "blocked"
  return Notification.permission === "granted" && (await findSubscription()) ? "on" : "off"
}

// One answer for the whole app, because several screens show it at the same time.
let found: PushState = "loading"
const listeners = new Set<() => void>()

async function check() {
  found = await findState()
  listeners.forEach((listener) => listener())
}
const recheck = () => check().catch(console.error)

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    recheck()
    // They may come back from their phone's settings.
    document.addEventListener("visibilitychange", recheck)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) document.removeEventListener("visibilitychange", recheck)
  }
}

/** Notifications on this device, and how to turn them on and off. */
export function usePush() {
  const publicKey = useMemberQuery(api.notifications.publicKey, {})
  const save = useMutation(api.notifications.save)
  const remove = useMutation(api.notifications.remove)
  const sendTest = useMutation(api.notifications.test)
  const onDevice = useSyncExternalStore<PushState>(subscribe, () => found, () => "loading")

  const turnOn = async () => {
    // Asked first, because an iPhone only listens right after a tap.
    const answer = await Notification.requestPermission()
    if (answer === "granted") {
      await registerWorker()
      const worker = await navigator.serviceWorker.ready
      const subscription = await worker.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey!,
      })
      await save(keysOf(subscription))
    }
    await check()
  }

  const turnOff = async () => {
    const subscription = await findSubscription()
    if (subscription) {
      await remove({ endpoint: subscription.endpoint })
      await subscription.unsubscribe()
    }
    await check()
  }

  const test = async () => {
    const subscription = await findSubscription()
    if (subscription) await sendTest({ endpoint: subscription.endpoint })
  }

  const state: PushState =
    publicKey === undefined ? "loading" : publicKey === null ? "unavailable" : onDevice
  return { state, turnOn, turnOff, test }
}

/**
 * Runs once for signed-in members. Sets up the offline page, and ties
 * notifications that are already on to whoever is signed in now.
 */
export function usePushSetup() {
  const publicKey = useMemberQuery(api.notifications.publicKey, {})
  const save = useMutation(api.notifications.save)

  useEffect(() => {
    if ("serviceWorker" in navigator) registerWorker().catch(console.error)
  }, [])

  useEffect(() => {
    if (!publicKey || !("serviceWorker" in navigator)) return
    findSubscription()
      .then((subscription) => subscription && save(keysOf(subscription)))
      .catch(console.error)
  }, [publicKey, save])
}

/** Takes a chat's notification away once the chat is on screen. */
export async function clearNotices(tag: string) {
  if (!("serviceWorker" in navigator)) return
  const worker = await navigator.serviceWorker.getRegistration("/")
  for (const notice of (await worker?.getNotifications({ tag })) ?? []) notice.close()
}
