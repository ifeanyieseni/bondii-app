/** Whole years since a YYYY-MM-DD birthday. */
export function ageOn(birthDate: string, now: number) {
  const today = new Date(now).toISOString().slice(0, 10)
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4))
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years
}

/** Other members see a first name only. The full name stays private. */
export function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0]
}
