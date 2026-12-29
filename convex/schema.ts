import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
import { giftId } from "./model/gifts"

const lastMessage = v.object({
  messageId: v.id("messages"),
  userId: v.id("users"),
  preview: v.string(),
  at: v.number(),
})

const voice = v.object({ storageId: v.id("_storage"), seconds: v.number() })

export const outingStatus = v.union(
  v.literal("pending"), // Waiting for the team. Only the host and the team know about it
  v.literal("declined"), // The host can change it and send it again
  v.literal("upcoming"),
  v.literal("cancelled"),
  v.literal("past") // It has started
)

export const codeKind = v.union(v.literal("signUp"), v.literal("reset"))

export const newsKind = v.union(
  v.literal("like"), // Someone likes you. Reads as a match once you like them too
  v.literal("joined"), // Someone is coming to a hangout you host
  v.literal("approved"), // The team's answer to a hangout you suggested
  v.literal("declined"),
  v.literal("cancelled"), // A hangout you were going to
  v.literal("soon") // A hangout you are going to starts in a few hours
)

export default defineSchema({
  // One row per sign-up, made before the email is confirmed. The address and
  // password live inside the Convex Auth components, never here.
  users: defineTable({}),

  // Codes emailed to people who are joining or need a new password. Each one is deleted when
  // it is used or expires.
  emailCodes: defineTable({
    kind: codeKind,
    email: v.string(),
    code: v.string(),
    linkCode: v.string(), // The long secret the auth library wants back
    browserHash: v.optional(v.string()), // Only the browser that asked can use the code
    wrongGuesses: v.number(),
    expiresAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_browser", ["browserHash"]),

  // Private to its owner. Other members only ever get what a query picks out.
  profiles: defineTable({
    userId: v.id("users"),
    fullName: v.string(),
    birthDate: v.string(), // YYYY-MM-DD
    gender: v.string(),
    phone: v.optional(v.string()), // No longer asked for. Only on old profiles, until their next edit
    occupation: v.optional(v.string()),
    country: v.string(),
    region: v.string(),
    interests: v.array(v.string()), // Empty until they choose some
    lookingFor: v.union(v.array(v.string()), v.string()), // One word only on old profiles, until their next edit
    // Asked for on the edit page, so these are missing until its first save.
    about: v.optional(v.string()),
    availability: v.optional(v.array(v.string())),
    hangoutIdeas: v.optional(v.array(v.string())),
    vibe: v.optional(v.array(v.string())),
    photoIds: v.array(v.id("_storage")), // Approved, so anyone may see them. The first is the main one
    pendingPhotoIds: v.optional(v.array(v.id("_storage"))), // Only for the owner and the team
    photoNote: v.optional(v.string()), // Why the team turned the last photo down
    // Set when the account is closed. The email stays taken, so it can't join again.
    closed: v.optional(v.object({ at: v.number(), reason: v.string() })),
    pausedAt: v.optional(v.number()), // Set while they take a break. Only people they chat with see them
    hidesOnline: v.optional(v.boolean()), // Set when nobody may see that they are online
  })
    .index("by_user", ["userId"])
    .index("by_country", ["country"]) // The newest first in a whole country, which the next one can't give
    .index("by_country_and_region", ["country", "region"])
    .index("by_closed_at", ["closed.at"]),

  // Which member a stored photo belongs to, so nobody can claim another's.
  photoOwners: defineTable({
    storageId: v.id("_storage"),
    userId: v.id("users"),
    // "held" is a photo that was waiting when its owner's account was closed.
    status: v.optional(v.union(v.literal("pending"), v.literal("approved"), v.literal("held"))),
  })
    .index("by_storage", ["storageId"])
    .index("by_status", ["status"]),

  // Called hangouts on screen. Members suggest free ones and the team approves them.
  // Only the team makes paid ones.
  outings: defineTable({
    hostId: v.optional(v.id("users")), // Not set when the Bondii team made it
    roomId: v.id("rooms"), // Its group chat. The members of the chat are the people going
    title: v.string(),
    description: v.string(),
    category: v.string(),
    startsAt: v.number(), // UTC milliseconds
    endsAt: v.number(),
    area: v.string(), // Shown to every member, such as "Victoria Island"
    region: v.string(), // The Nigerian state it is in
    meetingPoint: v.string(), // Only for the people going, and the team
    priceKobo: v.number(), // Whole kobo. 0 means free
    spotsTotal: v.number(),
    spotsTaken: v.number(),
    imageUrl: v.optional(v.string()),
    photoId: v.optional(v.id("_storage")), // The file behind imageUrl, when someone uploaded it
    status: outingStatus,
    note: v.optional(v.string()), // Why the team turned it down
  })
    .index("by_status_and_start", ["status", "startsAt"])
    .index("by_status_and_region_and_start", ["status", "region", "startsAt"])
    .index("by_host_and_status", ["hostId", "status"])
    .index("by_room", ["roomId"])
    .index("by_photo", ["photoId"]),

  // One row each time someone pays for a hangout. Kept when they leave or delete their
  // account, because money has to be accounted for.
  payments: defineTable({
    outingId: v.id("outings"),
    userId: v.id("users"),
    amountKobo: v.number(),
    provider: v.literal("test"), // No real money moved
    ticket: v.string(), // Shown at the door
    refundedAt: v.optional(v.number()),
  })
    .index("by_outing_and_user", ["outingId", "userId"])
    .index("by_outing_and_refund", ["outingId", "refundedAt"])
    .index("by_user_and_refund", ["userId", "refundedAt"]),

  // One row each time someone pays for Premium. The latest end date is the one that counts.
  // Kept for the accounts, like payments.
  premium: defineTable({
    userId: v.id("users"),
    plan: v.string(), // See lib/premium.ts
    amountKobo: v.number(),
    provider: v.literal("test"), // No real money moved
    endsAt: v.number(),
  }).index("by_user_and_end", ["userId", "endsAt"]),

  // One row each time someone pays for a gift. Kept for the accounts, like payments, also
  // when the message that shows it is gone.
  gifts: defineTable({
    fromId: v.id("users"),
    toId: v.id("users"),
    gift: giftId, // See lib/gifts.ts
    amountKobo: v.number(),
    provider: v.literal("test"), // No real money moved
    key: v.string(), // So one gift is never paid for twice
  }).index("by_from_and_key", ["fromId", "key"]),

  // One person's answer about another. Two likes open a chat between them.
  choices: defineTable({
    fromId: v.id("users"),
    toId: v.id("users"),
    choice: v.union(v.literal("like"), v.literal("pass")),
  })
    .index("by_from_and_to", ["fromId", "toId"])
    .index("by_from_and_choice", ["fromId", "choice"])
    .index("by_to_and_choice", ["toId", "choice"]),

  // Anywhere people talk: a community, a hangout, or two people who like each other.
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
        kind: v.literal("hangout"), // Its name and size are on the outing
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
    questionId: v.optional(v.string()), // Shows as a question from the game. See lib/game.ts
    voice: v.optional(voice), // A recording, only in a one-to-one chat
    gift: v.optional(giftId), // Shows as a gift, only in a one-to-one chat
    removed: v.optional(v.boolean()), // Taken down by the Bondii team
  })
    .index("by_room", ["roomId"])
    .index("by_voice", ["voice.storageId"])
    .index("by_user", ["userId"]),

  // The question game in a one-to-one chat. Answers stay hidden until both are in.
  gameAnswers: defineTable({
    roomId: v.id("rooms"),
    userId: v.id("users"),
    questionId: v.string(),
    answer: v.optional(v.string()), // Not set while the person isn't ready yet
    messageId: v.optional(v.id("messages")), // The card this answer put in the chat
  }).index("by_room_and_question", ["roomId", "questionId"]),

  blocks: defineTable({
    blockerId: v.id("users"),
    blockedId: v.id("users"),
  })
    .index("by_blocker_and_blocked", ["blockerId", "blockedId"])
    .index("by_blocked", ["blockedId"]),

  // Members who run Bondii. Added from the command line only. See team.ts.
  team: defineTable({ userId: v.id("users") }).index("by_user", ["userId"]),

  // What the team did, and who did it.
  teamLog: defineTable({
    teamUserId: v.id("users"),
    aboutId: v.id("users"),
    action: v.string(),
  }),

  // Browsers that show notifications. Each belongs to one sign-in, and stops with it.
  pushDevices: defineTable({
    userId: v.id("users"),
    sessionId: v.string(),
    endpoint: v.string(), // The browser's own address at Google, Apple or Mozilla
    p256dh: v.string(),
    auth: v.string(),
  })
    .index("by_user", ["userId"])
    .index("by_endpoint", ["endpoint"]),

  // For the Bondii team only. See team.ts.
  reports: defineTable({
    reporterId: v.union(v.id("users"), v.null()), // null when Bondii caught it itself
    reportedId: v.id("users"),
    reason: v.string(),
    details: v.string(),
    // A copy, so the evidence stays if the message goes.
    message: v.optional(
      v.object({
        roomId: v.id("rooms"),
        body: v.string(),
        messageId: v.optional(v.id("messages")), // Not set when it was never delivered
        voice: v.optional(voice), // Kept until the report is done, even if the message goes
      })
    ),
    status: v.union(v.literal("open"), v.literal("resolved")),
  })
    .index("by_status", ["status"])
    .index("by_voice_and_status", ["message.voice.storageId", "status"]),

  // What each person's notifications page lists. Only who and what: the words are worked
  // out when it is read, so it never shows something that is no longer true. See news.ts.
  news: defineTable({
    userId: v.id("users"), // Whose page it is on
    kind: newsKind,
    aboutId: v.optional(v.id("users")), // Who liked or joined
    outingId: v.optional(v.id("outings")),
    isUnread: v.boolean(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_unread", ["userId", "isUnread"])
    .index("by_user_and_subject", ["userId", "kind", "outingId", "aboutId"])
    .index("by_about", ["aboutId"]),

  // Questions to the Bondii team, and one answer to each.
  helpRequests: defineTable({
    userId: v.id("users"),
    topic: v.string(),
    body: v.string(),
    status: v.union(v.literal("open"), v.literal("answered")),
    reply: v.optional(v.string()), // Not set when the team closed it without one
    isUnread: v.boolean(), // There is a reply they haven't seen
  })
    .index("by_user", ["userId"])
    .index("by_status", ["status"]),

  // Emails kept on a developer's machine instead of being sent.
  localEmails: defineTable({
    to: v.string(),
    subject: v.string(),
    text: v.string(),
  }).index("by_to", ["to"]),
})
