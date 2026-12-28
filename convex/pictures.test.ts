import { describe, expect, test } from "vitest"
import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { addPhoto, idOf, member, PASSWORD, t, teamMember } from "../tests/app"

const plan = {
  category: "Movies",
  title: "Film and popcorn",
  description: "A film, popcorn and time to talk.",
  date: "2027-01-16",
  time: "14:00",
  hours: 3,
  region: "Lagos",
  area: "Yaba",
  meetingPoint: "Cinema entrance",
  groupSize: 6,
}
type Person = Awaited<ReturnType<typeof member>>
const view = async (person: Person, id: Id<"outings">) => (await person.query(api.outings.get, { id }))!
const isStored = (id: Id<"_storage">) =>
  t.run(async (ctx) => (await ctx.db.system.get("_storage", id)) !== null)

async function withPicture() {
  const ben = await member("ben@example.com", { fullName: "Ben Eze", gender: "male" })
  const team = await teamMember()
  const photoId = await addPhoto()
  const id = await ben.mutation(api.outings.propose, { ...plan, photoId })
  return { ben, team, photoId, id }
}

describe("a hangout's own picture", () => {
  test("goes to the team first, then shows to members", async () => {
    const { ben, team, id } = await withPicture()
    const chi = await member("chi@example.com")
    const mine = await view(ben, id)
    expect(mine).toMatchObject({ status: "pending", hasPhoto: true })
    expect(mine.imageUrl).not.toContain("unsplash")
    expect(await chi.query(api.outings.get, { id })).toBeNull()
    expect(await team.query(api.team.hangouts)).toMatchObject([{ photoUrl: mine.imageUrl }])
    await team.mutation(api.team.approveHangout, { id })
    expect(await view(chi, id)).toMatchObject({ hasPhoto: true, imageUrl: mine.imageUrl })
  })

  test("is optional, and the team isn't shown the stock one as if it was sent", async () => {
    const { ben, team } = await withPicture()
    const id = await ben.mutation(api.outings.propose, { ...plan, title: "Second film" })
    expect((await view(ben, id)).imageUrl).toContain("unsplash")
    expect((await view(ben, id)).hasPhoto).toBe(false)
    const waiting = await team.query(api.team.hangouts)
    expect(waiting.find(({ _id }) => _id === id)?.photoUrl).toBeNull()
  })

  test("can be kept, swapped or taken off after we ask for a change", async () => {
    const { ben, team, photoId, id } = await withPicture()
    const again = async (change: { photoId?: Id<"_storage"> | null }) => {
      await team.mutation(api.team.declineHangout, { id, reason: "picture" })
      expect((await view(ben, id)).note).toContain("another picture")
      await ben.mutation(api.outings.propose, { ...plan, ...change, id })
      return await view(ben, id)
    }
    const first = (await view(ben, id)).imageUrl
    expect(await again({})).toMatchObject({ hasPhoto: true, imageUrl: first })
    expect(await isStored(photoId)).toBe(true)

    const next = await addPhoto()
    expect(await again({ photoId: next })).toMatchObject({ hasPhoto: true })
    expect(await t.run((ctx) => ctx.db.get(id))).toMatchObject({ photoId: next })
    expect(await isStored(photoId)).toBe(false)

    const bare = await again({ photoId: null })
    expect(bare.hasPhoto).toBe(false)
    expect(bare.imageUrl).toContain("unsplash")
    expect(await isStored(next)).toBe(false)
  })

  test("must be a fresh photo file, not one that is used somewhere else", async () => {
    const { ben, photoId } = await withPicture()
    const [profilePhoto] = await t.run(async (ctx) => (await ctx.db.query("profiles").first())!.photoIds)
    for (const used of [photoId, profilePhoto]) {
      await expect(
        ben.mutation(api.outings.propose, { ...plan, photoId: used })
      ).rejects.toThrow("can't be used")
    }
    await expect(ben.mutation(api.profiles.addPhoto, { storageId: photoId })).rejects.toThrow("can't be used")
    const page = await addPhoto("text/html")
    await expect(ben.mutation(api.outings.propose, { ...plan, photoId: page })).rejects.toThrow("Choose a JPG")
    expect(await isStored(profilePhoto)).toBe(true)
  })

  test("is deleted with a hangout nobody saw", async () => {
    const { ben, photoId, id } = await withPicture()
    await ben.mutation(api.outings.cancel, { id })
    expect(await isStored(photoId)).toBe(false)
  })

  test("is deleted when its host deletes their account, and guests see the stock one", async () => {
    const { ben, team, photoId, id } = await withPicture()
    const chi = await member("chi@example.com")
    await team.mutation(api.team.approveHangout, { id })
    await chi.mutation(api.outings.join, { id })
    const benId = await idOf(ben)
    await ben.mutation(api.accounts.remove, { confirmation: PASSWORD })
    await t.mutation(internal.accounts.eraseRest, { userId: benId })
    expect(await isStored(photoId)).toBe(false)
    const left = await view(chi, id)
    expect(left).toMatchObject({ status: "cancelled", hasPhoto: false })
    expect(left.imageUrl).toContain("unsplash")
  })

  test("works for a paid hangout from the team, and goes up at once", async () => {
    const { ben, team } = await withPicture()
    const id = await team.mutation(api.team.addPaidHangout, {
      ...plan, priceNaira: 5000, photoId: await addPhoto(),
    })
    expect(await view(ben, id)).toMatchObject({ status: "upcoming", hasPhoto: true, priceKobo: 500_000 })
  })
})
