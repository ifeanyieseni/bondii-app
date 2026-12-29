import { v } from "convex/values"
import { GIFTS } from "../../lib/gifts"

export const giftId = v.union(...GIFTS.map(({ id }) => v.literal(id)))
