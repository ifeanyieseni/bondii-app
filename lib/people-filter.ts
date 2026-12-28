import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { STATES_BY_COUNTRY } from "@/lib/locations"
import { MINIMUM_AGE } from "@/lib/profile-rules"

/** The slider's top end means "this age or older". */
export const OLDEST = 70

export const NO_FILTERS = { gender: "", country: "", region: "", ages: [MINIMUM_AGE, OLDEST] }
export type Filters = typeof NO_FILTERS

const ageFrom = (value: string | null, fallback: number) => {
  const age = Number(value)
  return Number.isInteger(age) && age >= MINIMUM_AGE && age <= OLDEST ? age : fallback
}

/** Kept in the page address, so coming back from a profile keeps the filter. */
export function usePeopleFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const country = params.get("country") ?? ""
  const region = params.get("state") ?? ""
  const filters: Filters = {
    gender: params.get("show") ?? "",
    country,
    region: STATES_BY_COUNTRY[country]?.includes(region) ? region : "",
    ages: [ageFrom(params.get("from"), MINIMUM_AGE), ageFrom(params.get("to"), OLDEST)],
  }

  const setFilters = ({ gender, country, region, ages }: Filters) => {
    const next = new URLSearchParams(params)
    const answers = {
      show: gender,
      country,
      state: region,
      from: ages[0] === MINIMUM_AGE ? "" : String(ages[0]),
      to: ages[1] === OLDEST ? "" : String(ages[1]),
    }
    for (const [name, value] of Object.entries(answers)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false })
  }

  return { filters, setFilters }
}

/** The same filter, the way the server wants it. */
export const toQuery = ({ gender, country, region, ages: [minAge, maxAge] }: Filters) => ({
  gender: gender || undefined,
  country: country || undefined,
  region: region || undefined,
  minAge,
  maxAge: maxAge === OLDEST ? undefined : maxAge,
})

/** Whether two filters show the same people. */
export const isSameFilter = (one: Filters, other: Filters) =>
  JSON.stringify(toQuery(one)) === JSON.stringify(toQuery(other))
