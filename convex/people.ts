import { paginationOptsValidator, paginationResultValidator } from "convex/server"
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { fail, requireMember, requireNotPaused } from "./model/access"
import { limitTo } from "./model/limits"
import { pageOfNearest } from "./model/nearby"
import { addNews } from "./model/news"
import { notify } from "./model/notify"
import { findChoice, findOpen, likeEachOther, personCard, toCard } from "./model/people"
import { premiumUntil } from "./model/premium"
import { findDirectRoom, openDirectRoom } from "./model/rooms"
import { ageOn, inCommon } from "../lib/people"
import { allOf } from "../lib/profile-rules"

/**
 * Members to meet: your state first, then your country, then everyone else, and the
 * newest first in each. Leaves out you, anyone you already answered,
 * anyone blocked, and anyone whose photos are still being checked, so a page can come back short or even empty before the end.
 */
export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    gender: v.optional(v.string()),
    country: v.optional(v.string()),
    region: v.optional(v.string()), // Only together with its country
    minAge: v.optional(v.number()),
    maxAge: v.optional(v.number()),
    // Only with Premium. Without it they do nothing.
    lookingFor: v.optional(v.string()),
    interest: v.optional(v.string()),
    free: v.optional(v.string()), // One of the times in someone's availability
    forYou: v.optional(v.boolean()), // In each page, those who share your interests come first
  },
  returns: paginationResultValidator(personCard),
  handler: async (ctx, { paginationOpts, gender, country, region, minAge, maxAge, forYou, ...extra }) => {
    const me = await requireMember(ctx)
    const { lookingFor, interest, free } = (await premiumUntil(ctx, me.userId)) === null ? {} : extra
    const result = await pageOfNearest(ctx, me, { country, region }, paginationOpts)
    const page = []
    for (const profile of result.page) {
      if (profile.userId === me.userId) continue
      if (profile.photoIds.length === 0) continue // No approved photo yet
      if (gender !== undefined && profile.gender !== gender) continue
      if (lookingFor !== undefined && !allOf(profile.lookingFor).includes(lookingFor)) continue
      if (interest !== undefined && !profile.interests.includes(interest)) continue
      if (free !== undefined && !profile.availability?.includes(free)) continue
      const age = ageOn(profile.birthDate, Date.now())
      if (age < (minAge ?? 0) || age > (maxAge ?? Infinity)) continue
      if ((await findChoice(ctx, me.userId, profile.userId)) !== null) continue
      if ((await findOpen(ctx, me.userId, profile.userId)) === null) continue
      page.push(await toCard(ctx, profile))
    }
    if (forYou) {
      const shared = (card: { interests: string[] }) => inCommon(card.interests, me.interests).length
      page.sort((one, other) => shared(other) - shared(one))
    }
    return { ...result, page }
  },
})

const personDetails = personCard.extend({
  occupation: v.union(v.string(), v.null()),
  lookingFor: v.array(v.string()),
  about: v.union(v.string(), v.null()),
  availability: v.array(v.string()),
  hangoutIdeas: v.array(v.string()),
  vibe: v.array(v.string()),
  photoUrls: v.array(v.string()),
  isMe: v.boolean(),
  liked: v.boolean(),
  likesYou: v.boolean(),
  roomId: v.union(v.id("rooms"), v.null()), // Set once you both like each other
})

/** One member, or null when the link is wrong or you can't see each other. */
export const get = query({
  args: { id: v.string() },
  returns: v.union(v.null(), personDetails),
  handler: async (ctx, args) => {
    const me = await requireMember(ctx)
    const userId = ctx.db.normalizeId("users", args.id)
    const profile = userId === null ? null : await findOpen(ctx, me.userId, userId)
    if (userId === null || profile === null) return null
    const liked = (await findChoice(ctx, me.userId, userId))?.choice === "like"
    const likesYou = (await findChoice(ctx, userId, me.userId))?.choice === "like"
    const room = liked && likesYou ? await findDirectRoom(ctx, me.userId, userId) : null
    const photos = await Promise.all(profile.photoIds.map((photoId) => ctx.storage.getUrl(photoId)))
    return {
      ...(await toCard(ctx, profile)),
      occupation: profile.occupation ?? null,
      lookingFor: allOf(profile.lookingFor),
      about: profile.about ?? null,
      availability: profile.availability ?? [],
      hangoutIdeas: profile.hangoutIdeas ?? [],
      vibe: profile.vibe ?? [],
      photoUrls: photos.filter((url) => url !== null),
      isMe: userId === me.userId,
      liked,
      likesYou,
      roomId: room?._id ?? null,
    }
  },
})

/** People who like you, people you like, or with Premium the people you passed on. */
export const likes = query({
  args: {
    direction: v.union(v.literal("received"), v.literal("sent"), v.literal("passed")),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(
    personCard.extend({ roomId: v.union(v.id("rooms"), v.null()) })
  ),
  handler: async (ctx, { direction, paginationOpts }) => {
    const me = await requireMember(ctx)
    if (direction === "passed" && (await premiumUntil(ctx, me.userId)) === null) {
      return { page: [], isDone: true, continueCursor: "" }
    }
    const received = direction === "received"
    const choices = received
      ? ctx.db
          .query("choices")
          .withIndex("by_to_and_choice", (q) => q.eq("toId", me.userId).eq("choice", "like"))
      : ctx.db
          .query("choices")
          .withIndex("by_from_and_choice", (q) =>
            q.eq("fromId", me.userId).eq("choice", direction === "passed" ? "pass" : "like")
          )
    const result = await choices.order("desc").paginate(paginationOpts)
    const page = []
    for (const { fromId, toId } of result.page) {
      const userId = received ? fromId : toId
      const profile = await findOpen(ctx, me.userId, userId)
      if (profile === null) continue
      // You already said no to them.
      if (received && (await findChoice(ctx, me.userId, userId))?.choice === "pass") continue
      const room = (await likeEachOther(ctx, me.userId, userId))
        ? await findDirectRoom(ctx, me.userId, userId)
        : null
      page.push({ ...(await toCard(ctx, profile)), roomId: room?._id ?? null })
    }
    return { ...result, page }
  },
})

/** Like, pass, or take the answer back. Gives the chat when you both like each other. */
export const choose = mutation({
  args: {
    userId: v.id("users"),
    choice: v.union(v.literal("like"), v.literal("pass"), v.literal("none")),
  },
  returns: v.union(v.id("rooms"), v.null()),
  handler: async (ctx, { userId, choice }) => {
    const me = await requireMember(ctx)
    await limitTo(ctx, "choosePerson", me.userId)
    if (userId === me.userId) fail("That's your own profile")
    if (choice === "like") requireNotPaused(me)
    if ((await findOpen(ctx, me.userId, userId)) === null) fail("This person isn't available")

    const existing = await findChoice(ctx, me.userId, userId)
    if (choice === "none") {
      if (existing !== null) await ctx.db.delete("choices", existing._id)
    } else if (existing === null) {
      await ctx.db.insert("choices", { fromId: me.userId, toId: userId, choice })
    } else if (existing.choice !== choice) {
      await ctx.db.patch("choices", existing._id, { choice })
    }
    const isMatch = await likeEachOther(ctx, me.userId, userId)
    if (choice === "like" && existing?.choice !== "like") {
      // A match is worth telling even when they already heard about an earlier like.
      const isFirstMatch = isMatch && (await findDirectRoom(ctx, me.userId, userId)) === null
      const newsId = await addNews(ctx, { userId, kind: "like", aboutId: me.userId }, isFirstMatch)
      if (newsId !== null) await notify(ctx, { kind: "like", newsId })
    }
    if (!isMatch) return null
    return await openDirectRoom(ctx, me.userId, userId)
  },
})
