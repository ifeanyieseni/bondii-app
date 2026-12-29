import { useState } from "react"
import { refundUntil } from "@/lib/ticket-rules"
import { useIsBefore } from "@/lib/use-is-before"

/**
 * Until when leaving a paid hangout gives the money back, and whether that is still so. The
 * server has the last word, for when this device's clock is wrong: see `endRefunds`.
 */
export function useRefund(startsAt: number) {
  const lastRefund = refundUntil(startsAt)
  const isBefore = useIsBefore(lastRefund)
  const [hasEnded, setHasEnded] = useState(false)
  return { lastRefund, canRefund: isBefore && !hasEnded, endRefunds: () => setHasEnded(true) }
}
