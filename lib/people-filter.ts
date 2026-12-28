import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { STATES_BY_COUNTRY } from "@/lib/locations"
import { PREMIUM_FILTERS } from "@/lib/premium"
import { MINIMUM_AGE } from "@/lib/profile-rules"
import { usePremiumEnd } from "@/lib/use-premium"

/** The slider's top end means "this age or older". */
export const OLDEST = 70

export const NO_FILTERS = {
  gender: "",
  country: "",
  region: "",
  ages: [MINIMUM_AGE, OLDEST],
  // Only with Premium
  lookingFor: "",
  interest: "",
  free: "",
}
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
  const hasPremium = usePremiumEnd() !== null
  /** An extra filter from the address, unless Premium ended or it isn't one of the choices. */
  const extra = (id: (typeof PREMIUM_FILTERS)[number]["id"]) => {
    const value = params.get(id) ?? ""
    const { options } = PREMIUM_FILTERS.find((filter) => filter.id === id)!
    return hasPremium && options.some((option) => option.id === value) ? value : ""
  }
  const country = params.get("country") ?? ""
  const region = params.get("state") ?? ""
  const filters: Filters = {
    gender: params.get("show") ?? "",
    country,
    region: STATES_BY_COUNTRY[country]?.includes(region) ? region : "",
    ages: [ageFrom(params.get("from"), MINIMUM_AGE), ageFrom(params.get("to"), OLDEST)],
    lookingFor: extra("lookingFor"),
    interest: extra("interest"),
    free: extra("free"),
  }

  const setFilters = ({ gender, country, region, ages, ...extras }: Filters) => {
    const next = new URLSearchParams(params)
    const answers = {
      show: gender,
      country,
      state: region,
      from: ages[0] === MINIMUM_AGE ? "" : String(ages[0]),
      to: ages[1] === OLDEST ? "" : String(ages[1]),
      ...extras,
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
export const toQuery = ({ gender, country, region, ages: [minAge, maxAge], ...extras }: Filters) => ({
  gender: gender || undefined,
  country: country || undefined,
  region: region || undefined,
  minAge,
  maxAge: maxAge === OLDEST ? undefined : maxAge,
  lookingFor: extras.lookingFor || undefined,
  interest: extras.interest || undefined,
  free: extras.free || undefined,
})

/** Whether two filters show the same people. */
export const isSameFilter = (one: Filters, other: Filters) =>
  JSON.stringify(toQuery(one)) === JSON.stringify(toQuery(other))
