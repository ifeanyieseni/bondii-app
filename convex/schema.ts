import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"

const lastMessage = v.object({
  messageId: v.id("messages"),
  userId: v.id("users"),
  preview: v.string(),
  at: v.number(),
})

export default defineSchema({
  // One row per sign-up, made before the email is confirmed. The address and
  // password live inside the Convex Auth components, never here.
  users: defineTable({}),

  // Private to its owner. Other members only ever get what a query picks out.
  profiles: defineTable({
    userId: v.id("users"),
    fullName: v.string(),
    birthDate: v.string(), // YYYY-MM-DD
    gender: v.string(),
    phone: v.string(), // With the country code, digits only after the +
    occupation: v.string(),
    country: v.string(),
    region: v.string(),
    interests: v.array(v.string()),
    lookingFor: v.string(),
    photoIds: v.array(v.id("_storage")), // The first one is the main photo
    // Set when the account is closed. The email stays taken, so it can't join again.
    closed: v.optional(v.object({ at: v.number(), reason: v.string() })),
  }).index("by_user", ["userId"]),

  // Which member a stored photo belongs to, so nobody can claim another's.
  photoOwners: defineTable({
    storageId: v.id("_storage"),
    userId: v.id("users"),
  }).index("by_storage", ["storageId"]),

  outings: defineTable({
    title: v.string(),
    description: v.string(),
    category: v.string(),
    startsAt: v.number(), // UTC milliseconds
    endsAt: v.number(),
    area: v.string(), // Shown to every member, such as "Victoria Island, Lagos"
    meetingPoint: v.string(), // Never returned to someone who has not booked
    priceKobo: v.number(), // Whole kobo. 0 means free
    spotsTotal: v.number(),
    spotsTaken: v.number(),
    imageUrl: v.optional(v.string()),
    status: v.union(v.literal("upcoming"), v.literal("past")),
  }).index("by_status_and_start", ["status", "startsAt"]),

  // One person's answer about another. Two likes open a chat between them.
  choices: defineTable({
    fromId: v.id("users"),
    toId: v.id("users"),
    choice: v.union(v.literal("like"), v.literal("pass")),
  })
    .index("by_from_and_to", ["fromId", "toId"])
    .index("by_from_and_choice", ["fromId", "choice"])
    .index("by_to_and_choice", ["toId", "choice"]),

  // Anywhere people talk: a community, or two people who like each other.
  rooms: defineTable(
    v.union(
      v.object({
        kind: v.literal("community"),
        name: v.string(),
        description: v.string(),
        topic: v.string(),
        memberCount: v.number(),
        messageCount: v.number(),
        lastMessage: v.optional(lastMessage),
      }),
      v.object({
        kind: v.literal("direct"),
        pairKey: v.string(), // Both user ids in order, so a pair has one chat
        messageCount: v.number(),
        lastMessage: v.optional(lastMessage),
      })
    )
  )
    .index("by_kind", ["kind"])
    .index("by_pair_key", ["pairKey"]),

  roomMembers: defineTable({
    roomId: v.id("rooms"),
    userId: v.id("users"),
    readCount: v.number(), // Unread is the room's messageCount minus this
  })
    .index("by_room_and_user", ["roomId", "userId"])
    .index("by_user", ["userId"]),

  messages: defineTable({
    roomId: v.id("rooms"),
    userId: v.id("users"),
    body: v.string(),
    removed: v.optional(v.boolean()), // Taken down by the Bondii team
  }).index("by_room", ["roomId"]),

  blocks: defineTable({
    blockerId: v.id("users"),
    blockedId: v.id("users"),
  }).index("by_blocker_and_blocked", ["blockerId", "blockedId"]),

  // For the Bondii team only. See moderation.ts.
  reports: defineTable({
    reporterId: v.union(v.id("users"), v.null()), // null when Bondii caught it itself
    reportedId: v.id("users"),
    reason: v.string(),
    details: v.string(),
    // A copy, so the evidence stays if the message goes.
    message: v.optional(v.object({ roomId: v.id("rooms"), body: v.string() })),
    status: v.union(v.literal("open"), v.literal("resolved")),
  }).index("by_status", ["status"]),

  // Emails kept on a developer's machine instead of being sent.
  localEmails: defineTable({
    to: v.string(),
    subject: v.string(),
    text: v.string(),
  }).index("by_to", ["to"]),
})
