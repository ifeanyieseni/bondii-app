import { lagosTime, stockPicture, type outingRules } from "../../lib/outing-rules"
import { fail } from "./access"
import { refuseSexualWords } from "./moderation"

const HOUR = 60 * 60 * 1000

/** Turns the form's answers into what is saved. Stops at the first wrong one. */
export function readPlan(rules: typeof outingRules, answers: object) {
  const checked = rules.safeParse(answers)
  if (!checked.success) fail(checked.error.issues[0].message)
  const { date, time, hours, groupSize, priceNaira = 0, ...words } = checked.data
  const { title, description, area, meetingPoint } = words
  refuseSexualWords([title, description, area, meetingPoint], "hangout")
  const startsAt = lagosTime(date, time)
  return {
    ...words,
    startsAt,
    endsAt: startsAt + hours * HOUR,
    priceKobo: priceNaira * 100,
    spotsTotal: groupSize,
    imageUrl: stockPicture(words.category),
  }
}
