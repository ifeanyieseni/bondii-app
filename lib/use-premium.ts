import { api } from "@/convex/_generated/api"
import { useMemberQuery } from "@/lib/use-member-query"

/** When your Premium ends, null when you don't have it, or undefined while that loads. */
export const usePremiumEnd = () => useMemberQuery(api.premium.mine, {})?.endsAt
