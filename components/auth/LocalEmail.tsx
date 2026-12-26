"use client"

import { useQuery } from "convex/react"
import { api } from "@/convex/_generated/api"

/** On a developer's machine no email is sent, so its code or link is shown here instead. */
export function LocalEmail({ email }: { email: string }) {
  const content = useQuery(api.localEmails.latest, { to: email })
  if (!content) return null
  return (
    <p className="border-t border-white/10 pt-6 text-center text-xs text-white/60">
      Testing on this computer: no email was sent.{" "}
      {content.startsWith("http") ? (
        <a href={content} className="text-brand-gold underline underline-offset-2">
          Open the link from the email
        </a>
      ) : (
        <>
          The code is <span className="text-brand-gold tabular-nums">{content}</span>
        </>
      )}
    </p>
  )
}
