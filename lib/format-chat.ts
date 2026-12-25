import { format, isSameDay, isThisYear, isToday, isYesterday } from "date-fns"

export const formatTime = (time: number) => format(time, "h:mm a")

/** "Today", "Yesterday" or "Friday 12 December". */
export function formatDay(time: number) {
  if (isToday(time)) return "Today"
  if (isYesterday(time)) return "Yesterday"
  return format(time, isThisYear(time) ? "EEEE d MMMM" : "d MMMM yyyy")
}

/** The short form for a list of chats. */
export function formatWhen(time: number) {
  if (isToday(time)) return formatTime(time)
  if (isYesterday(time)) return "Yesterday"
  return format(time, isThisYear(time) ? "d MMM" : "d MMM yyyy")
}

export const isNewDay = (time: number, previous: number | undefined) =>
  previous === undefined || !isSameDay(time, previous)

export const formatMembers = (count: number) => `${count} ${count === 1 ? "member" : "members"}`
