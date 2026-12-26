import { REPORT_REASONS } from "./chat-rules"

/** Why a photo was turned down. The member sees the message on their profile. */
export const PHOTO_REASONS = [
  { id: "unclear", label: "Face isn't clear", message: "We couldn't see your face clearly" },
  { id: "not_them", label: "Not a photo of them", message: "It didn't look like a photo of you" },
  { id: "child", label: "Shows a child", message: "It showed a child" },
  { id: "unsuitable", label: "Doesn't suit Bondii", message: "It didn't follow our guidelines" },
] as const

export const reasonLabel = (id: string) =>
  REPORT_REASONS.find((reason) => reason.id === id)?.label ?? "Something else"
