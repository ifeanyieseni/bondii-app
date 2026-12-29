import { api } from "@/convex/_generated/api"
import { useIsBefore } from "@/lib/use-is-before"
import { useMemberQuery } from "@/lib/use-member-query"

/** When your Premium ends, null when you don't have it, or undefined while that loads. */
export function usePremiumEnd() {
  const endsAt = useMemberQuery(api.premium.mine, {})?.endsAt
  const isOn = useIsBefore(endsAt ?? 0)
  return endsAt && !isOn ? null : endsAt
}
