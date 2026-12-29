import { v, type Infer } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { env, internalMutation, internalQuery, mutation, query, type QueryCtx } from "./_generated/server"
import { fail, findProfile, isTeam, requireMember } from "./model/access"
import { limitTo } from "./model/limits"
import { findLike } from "./model/news"
import { canNotify, devicesOf, notify, notifyAbout } from "./model/notify"
import { findVisible } from "./model/people"
import { findOutingOf } from "./model/rooms"
import { formatDay, formatTimes } from "../lib/format-outing"
import { firstName } from "../lib/people"
import { isPushAddress } from "../lib/push-rules"

const MOST_DEVICES = 10
const MEMBERS_AT_ONCE = 100
const PREVIEW_LENGTH = 120

/** What a browser needs to turn notifications on. Null while they aren't set up. */
export const publicKey = query({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    await requireMember(ctx)
    return canNotify() ? env.VAPID_PUBLIC_KEY! : null
  },
})

const findDevice = (ctx: QueryCtx, endpoint: string) =>
  ctx.db
    .query("pushDevices")
    .withIndex("by_endpoint", (q) => q.eq("endpoint", endpoint))
    .unique()

/** Sends this browser's notifications to you from now on, and to nobody else. */
export const save = mutation({
  args: { endpoint: v.string(), p256dh: v.string(), auth: v.string() },
  returns: v.null(),
  handler: async (ctx, { endpoint, p256dh, auth }) => {
    const me = await requireMember(ctx)
    const isKey = /^[\w-]{16,200}$/
    if (!isPushAddress(endpoint) || !isKey.test(p256dh) || !isKey.test(auth)) {
      fail("Notifications don't work in this browser")
    }
    const { subject: sessionId } = (await ctx.auth.getUserIdentity())!
    const device = { userId: me.userId, sessionId, endpoint, p256dh, auth }

    const existing = await findDevice(ctx, endpoint)
    if (existing?.userId === me.userId && existing.sessionId === sessionId) return null
    await limitTo(ctx, "saveDevice", me.userId)
    if (existing !== null) {
      await ctx.db.replace("pushDevices", existing._id, device)
      return null
    }
    const mine = await ctx.db
      .query("pushDevices")
      .withIndex("by_user", (q) => q.eq("userId", me.userId))
      .collect()
    // The oldest makes room, because it is the one most likely gone.
    if (mine.length >= MOST_DEVICES) await ctx.db.delete("pushDevices", mine[0]._id)
    await ctx.db.insert("pushDevices", device)
    return null
  },
})

export const remove = mutation({
  args: { endpoint: v.string() },
  returns: v.null(),
  handler: async (ctx, { endpoint }) => {
    const me = await requireMember(ctx)
    const device = await findDevice(ctx, endpoint)
    if (device?.userId === me.userId) await ctx.db.delete("pushDevices", device._id)
    return null
  },
})

/** Shows a notification on this device, so you can see that it works. */
export const test = mutation({
  args: { endpoint: v.string() },
  returns: v.null(),
  handler: async (ctx, { endpoint }) => {
    const me = await requireMember(ctx)
    const device = await findDevice(ctx, endpoint)
    if (device?.userId !== me.userId) fail("Turn notifications on first")
    await limitTo(ctx, "testDevice", me.userId)
    await notify(ctx, { kind: "test", deviceId: device._id })
    return null
  },
})

const notice = v.object({
  title: v.string(),
  body: v.string(),
  url: v.string(), // A page on Bondii, starting with /
  tag: v.string(), // A newer notice with the same tag takes the older one's place
})
type Notice = Infer<typeof notice>

/** Who to tell, a page at a time. Everything is checked again, as things may have changed. */
export const batch = internalQuery({
  args: { about: notifyAbout, cursor: v.union(v.string(), v.null()) },
  returns: v.union(
    v.null(),
    v.object({
      notice,
      devices: v.array(
        v.object({
          id: v.id("pushDevices"),
          endpoint: v.string(),
          p256dh: v.string(),
          auth: v.string(),
        })
      ),
      signedOut: v.array(v.id("pushDevices")),
      next: v.union(v.string(), v.null()),
    })
  ),
  handler: async (ctx, { about, cursor }) => {
    if (about.kind === "test") {
      const device = await ctx.db.get("pushDevices", about.deviceId)
      if (device === null) return null
      const text = { title: "Bondii", body: "Notifications are working" }
      return await tell(ctx, { ...text, url: "/notifications?tab=settings", tag: "test" }, [device.userId], null, device._id)
    }

    if (about.kind === "outingNews" || about.kind === "outingJoined") {
      return await tellAboutOuting(ctx, about, cursor)
    }

    if (about.kind === "like") {
      const news = await ctx.db.get("news", about.newsId)
      if (!news?.isUnread || !news.aboutId) return null
      const reader = await findProfile(ctx, news.userId)
      const like = await findLike(ctx, news.userId, news.aboutId)
      if (reader === null || reader.closed || like === null) return null
      const name = firstName(like.profile.fullName)
      const text = like.roomId
        ? { title: `You and ${name} like each other`, body: "You can chat now", url: `/chats/${like.roomId}` }
        : { title: `${name} likes you`, body: "See their profile", url: `/people/${news.aboutId}` }
      return await tell(ctx, { ...text, tag: `like-${news.aboutId}` }, [news.userId], null)
    }

    if (about.kind === "helpReply") {
      const request = await ctx.db.get("helpRequests", about.requestId)
      if (!request?.isUnread) return null
      const text = { title: "Bondii team", body: "We answered your message", url: "/help", tag: "help" }
      return await tell(ctx, text, [request.userId], null)
    }

    if (about.kind !== "message") {
      const rows = await ctx.db.query("team").take(MEMBERS_AT_ONCE)
      const team = await Promise.all(
        rows.map(async ({ userId }) => {
          const profile = await findProfile(ctx, userId)
          return profile !== null && (await isTeam(ctx, profile)) ? userId : null
        })
      )
      const { body, tab } = {
        photo: { body: "A new photo is waiting to be checked", tab: "photos" },
        outing: { body: "A new hangout is waiting to be checked", tab: "hangouts" },
        report: { body: "There is a new report", tab: "reports" },
        help: { body: "Someone needs help", tab: "help" },
      }[about.kind]
      const text = { title: "Bondii team", body, url: `/team?tab=${tab}`, tag: `team-${about.kind}` }
      return await tell(ctx, text, team.filter((userId) => userId !== null), null)
    }

    const message = await ctx.db.get("messages", about.messageId)
    const room = message && (await ctx.db.get("rooms", message.roomId))
    const author = message && (await findProfile(ctx, message.userId))
    if (!room || !author || message.removed || author.closed) return null
    const members = await ctx.db
      .query("roomMembers")
      .withIndex("by_room_and_user", (q) => q.eq("roomId", room._id))
      .paginate({ cursor, numItems: MEMBERS_AT_ONCE })

    const wanted = members.page.filter(({ userId, readCount }) => {
      if (userId === author.userId) return false
      // A community speaks up once, then stays quiet until you have read it.
      // So does a hangout.
      return room.kind === "direct" ? readCount < about.number : readCount === about.number - 1
    })
    // Leaves out anyone who can't see the author, because of a block.
    const readers = await Promise.all(
      wanted.map(async ({ userId }) => {
        const reader = await findProfile(ctx, userId)
        if (reader === null || reader.closed) return null
        return (await findVisible(ctx, userId, author.userId)) ? userId : null
      })
    )
    const name = firstName(author.fullName)
    const words = message.body.slice(0, PREVIEW_LENGTH)
    const title =
      room.kind === "direct"
        ? name
        : room.kind === "community"
          ? room.name
          : ((await findOutingOf(ctx, room._id))?.title ?? "Hangout")
    return await tell(
      ctx,
      {
        title,
        body: room.kind === "direct" ? words : `${name}: ${words}`,
        url: `/chats/${room._id}`,
        tag: room._id,
      },
      readers.filter((userId) => userId !== null),
      members.isDone ? null : members.continueCursor
    )
  },
})

type OutingAbout = Extract<Infer<typeof notifyAbout>, { kind: "outingNews" | "outingJoined" }>

/** News for a hangout's host, or for everyone going. Quiet when it is out of date. */
async function tellAboutOuting(ctx: QueryCtx, about: OutingAbout, cursor: string | null) {
  const outing = await ctx.db.get("outings", about.outingId)
  if (outing === null) return null
  const text = { title: outing.title, url: `/outings/${outing._id}`, tag: `outing-${outing._id}` }
  const isOn = outing.status === "upcoming"

  if (about.kind === "outingJoined") {
    const guest = outing.hostId && (await findVisible(ctx, outing.hostId, about.userId))
    if (!isOn || !guest) return null
    return await tell(ctx, { ...text, body: `${firstName(guest.fullName)} is coming` }, [outing.hostId!], null)
  }

  if (about.news === "approved" || about.news === "declined") {
    if (!outing.hostId || (about.news === "approved" ? !isOn : outing.status !== "declined")) return null
    const body = isOn ? "Approved. Members can join now" : `Not approved yet. ${outing.note}`
    return await tell(ctx, { ...text, body }, [outing.hostId], null)
  }

  if (about.news === "cancelled" ? outing.status !== "cancelled" : !isOn) return null
  const members = await ctx.db
    .query("roomMembers")
    .withIndex("by_room_and_user", (q) => q.eq("roomId", outing.roomId))
    .paginate({ cursor, numItems: MEMBERS_AT_ONCE })
  const body =
    about.news === "cancelled"
      ? `Cancelled. It was planned for ${formatDay(outing.startsAt)}${outing.priceKobo > 0 ? ". Your payment is refunded" : ""}`
      : `${formatDay(outing.startsAt)}, ${formatTimes(outing.startsAt, outing.endsAt)}. Open Bondii for the meeting point`
  return await tell(
    ctx,
    { ...text, body },
    [
      ...members.page.map(({ userId }) => userId).filter((userId) => userId !== about.exceptId),
      ...((cursor === null && about.leftIds) || []),
    ],
    members.isDone ? null : members.continueCursor
  )
}

/** The devices of these people, or only the one named. */
async function tell(
  ctx: QueryCtx,
  notice: Notice,
  userIds: Id<"users">[],
  next: string | null,
  only?: Id<"pushDevices">
) {
  const found = await Promise.all(userIds.map((userId) => devicesOf(ctx, userId)))
  const toSend = ({ _id: id, endpoint, p256dh, auth }: Doc<"pushDevices">) => ({
    id, endpoint, p256dh, auth,
  })
  return {
    notice,
    devices: found
      .flatMap(({ live }) => live)
      .filter(({ _id }) => only === undefined || _id === only)
      .map(toSend),
    signedOut: found.flatMap(({ signedOut }) => signedOut),
    next,
  }
}

/** Devices that signed out, or where the person turned notifications off. */
export const forget = internalMutation({
  args: { ids: v.array(v.id("pushDevices")) },
  returns: v.null(),
  handler: async (ctx, { ids }) => {
    for (const id of ids) {
      if ((await ctx.db.get("pushDevices", id)) !== null) await ctx.db.delete("pushDevices", id)
    }
    return null
  },
})
