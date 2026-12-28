// Outings happen in Nigeria, so times are shown in Lagos time everywhere.
const timeZone = "Africa/Lagos"
const day = new Intl.DateTimeFormat("en-GB", {
  timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric",
})
const time = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" })

export function formatDay(startsAt: number) {
  return day.format(startsAt)
}

export function formatTimes(startsAt: number, endsAt: number) {
  return `${time.format(startsAt)} to ${time.format(endsAt)}`
}

export const formatMoment = (at: number) => `${day.format(at)}, ${time.format(at)}`

export const formatPlace = ({ area, region }: { area: string; region: string }) =>
  `${area}, ${region}`

export const formatGoing = (count: number) => `${count} going`

export function formatPrice(priceKobo: number) {
  if (priceKobo === 0) return "Free"
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: priceKobo % 100 === 0 ? 0 : 2,
  }).format(priceKobo / 100)
}

export function formatSpots(spotsLeft: number) {
  if (spotsLeft === 0) return "Full"
  return `${spotsLeft} ${spotsLeft === 1 ? "space" : "spaces"} left`
}
