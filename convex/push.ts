"use node"

import { v } from "convex/values"
import { sendNotification } from "web-push"
import { internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { env, internalAction } from "./_generated/server"
import { notifyAbout } from "./model/notify"

const DAY_IN_SECONDS = 24 * 60 * 60

/** Hands a notification to Google, Apple or Mozilla, which can't read what it says. */
export const deliver = internalAction({
  args: { about: notifyAbout },
  returns: v.null(),
  handler: async (ctx, { about }): Promise<null> => {
    const site = env.SITE_URL ?? ""
    const vapidDetails = {
      // Apple refuses anything that isn't a real https address here.
      subject: site.startsWith("https://") ? site : "https://bondii.bond",
      publicKey: env.VAPID_PUBLIC_KEY!,
      privateKey: env.VAPID_PRIVATE_KEY!,
    }
    let cursor: string | null = null
    do {
      const batch: Batch = await ctx.runQuery(internal.notifications.batch, { about, cursor })
      if (batch === null) return null
      const text = JSON.stringify(batch.notice)
      const gone = await Promise.all(
        batch.devices.map(async ({ id, endpoint, p256dh, auth }) => {
          try {
            await sendNotification({ endpoint, keys: { p256dh, auth } }, text, {
              vapidDetails,
              TTL: DAY_IN_SECONDS,
              urgency: "high",
              timeout: 10_000,
            })
          } catch (problem) {
            const status = (problem as { statusCode?: number }).statusCode
            if (status === 404 || status === 410) return id // Turned off on the device
            console.error(`A notification to ${new URL(endpoint).hostname} failed`, status)
          }
          return null
        })
      )
      const ids = [...batch.signedOut, ...gone.filter((id) => id !== null)]
      if (ids.length > 0) await ctx.runMutation(internal.notifications.forget, { ids })
      cursor = batch.next
    } while (cursor !== null)
    return null
  },
})

type Batch = {
  notice: { title: string; body: string; url: string; tag: string }
  devices: { id: Id<"pushDevices">; endpoint: string; p256dh: string; auth: string }[]
  signedOut: Id<"pushDevices">[]
  next: string | null
} | null
