import type { PaginationOptions, PaginationResult } from "convex/server"
import type { Doc } from "../_generated/dataModel"
import type { QueryCtx } from "../_generated/server"
import { fail } from "./access"

interface Place {
  country: string
  region: string
}

/** One group of members. The groups never overlap, so nobody is listed twice. */
type Group =
  | { kind: "state"; country: string; region: string }
  | { kind: "country"; country: string; exceptRegion?: string }
  | { kind: "elsewhere"; exceptCountry: string }

const MOST_ROWS_READ = 1000

/** Your state, then the rest of your country, then everywhere else. */
function groupsFor(me: Place, { country, region }: Partial<Place>): Group[] {
  if (region !== undefined) {
    if (country === undefined) fail("Choose a country first")
    return [{ kind: "state", country, region }]
  }
  if (country !== undefined && country !== me.country) return [{ kind: "country", country }]
  const myCountry: Group[] = [
    { kind: "state", country: me.country, region: me.region },
    { kind: "country", country: me.country, exceptRegion: me.region },
  ]
  if (country !== undefined) return myCountry
  return [...myCountry, { kind: "elsewhere", exceptCountry: me.country }]
}

/** The newest members of one group first. */
function membersOf(ctx: QueryCtx, group: Group) {
  const profiles = ctx.db.query("profiles")
  if (group.kind === "state") {
    return profiles
      .withIndex("by_country_and_region", (q) =>
        q.eq("country", group.country).eq("region", group.region)
      )
      .order("desc")
  }
  if (group.kind === "country") {
    return profiles
      .withIndex("by_country", (q) => q.eq("country", group.country))
      .order("desc")
      .filter((q) => q.neq(q.field("region"), group.exceptRegion))
  }
  return profiles.order("desc").filter((q) => q.neq(q.field("country"), group.exceptCountry))
}

// A cursor here is the group's number, a mark, then the database's own cursor.
// ":" means the group goes on from there, and "!" that it ended there.
const writeCursor = (index: number, isEnd: boolean, inner: string) =>
  `${index}${isEnd ? "!" : ":"}${inner}`

function readCursor(cursor: string) {
  const [, index, mark, inner] = /^(\d)([:!])([^]*)$/.exec(cursor) ?? fail("Start again")
  return { index: Number(index), isEnd: mark === "!", inner }
}

/** One page of members, nearest group first. */
export async function pageOfNearest(
  ctx: QueryCtx,
  me: Place,
  filter: Partial<Place>,
  options: PaginationOptions
): Promise<PaginationResult<Doc<"profiles">>> {
  const groups = groupsFor(me, filter)
  const from = options.cursor === null ? null : readCursor(options.cursor)
  const index = from === null ? 0 : from.index + (from.isEnd ? 1 : 0)
  const group = groups[index] ?? fail("Start again")

  const result = await membersOf(ctx, group).paginate({
    ...options,
    cursor: from === null || from.isEnd ? null : from.inner,
    ...(options.endCursor ? { endCursor: readCursor(options.endCursor).inner } : {}),
    maximumRowsRead: MOST_ROWS_READ,
  })
  return {
    ...result,
    isDone: result.isDone && index === groups.length - 1,
    continueCursor: writeCursor(index, result.isDone, result.continueCursor),
    ...(result.splitCursor ? { splitCursor: writeCursor(index, false, result.splitCursor) } : {}),
  }
}
