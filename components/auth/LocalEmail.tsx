"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"

/** On a developer's machine no email is sent, so its code is shown here instead. */
export function LocalEmail({ email }: { email: string }) {
  const code = useQuery(api.localEmails.latest, { to: email })
  if (!code) return null
  return (
    <p className="border-t border-white/10 pt-6 text-center text-xs text-white/60">
      Testing on this computer: no email was sent. The code is{" "}
      <span className="text-brand-gold tabular-nums">{code}</span>
    </p>
  )
}
