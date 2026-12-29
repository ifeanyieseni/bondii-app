import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import { useState } from "react"
import type { api } from "@/convex/_generated/api"
import { RoomAvatar } from "@/components/chats/RoomAvatar"
import { formatWhen } from "@/lib/format-chat"
import { formatDay, formatMoment } from "@/lib/format-outing"

type News = FunctionReturnType<typeof api.news.list>["page"][number]

/** What a piece of news says, and the page it opens. */
function describe({ kind, person, roomId, outing }: News) {
  if (outing === null) {
    return roomId === null
      ? { title: `${person?.name} likes you`, detail: "See their profile", href: `/people/${person?.userId}` }
      : { title: `You and ${person?.name} like each other`, detail: "You can chat now", href: `/chats/${roomId}` }
  }
  const href = `/outings/${outing._id}`
  switch (kind) {
    case "joined":
      return { title: `${person?.name} joined your hangout`, detail: outing.title, href }
    case "approved":
      return { title: "Your hangout is approved", detail: outing.title, href }
    case "declined":
      return { title: "Your hangout needs a change", detail: `${outing.title}. ${outing.note ?? ""}`, href }
    case "cancelled":
      return {
        title: `${outing.title} is cancelled`,
        detail: `It was planned for ${formatDay(outing.startsAt)}${outing.isPaid ? ". Your payment is refunded" : ""}`,
        href,
      }
    default:
      return { title: `Coming up: ${outing.title}`, detail: formatMoment(outing.startsAt), href }
  }
}

export function NewsRow({ news }: { news: News }) {
  // Opening the page marks it as read. The dot stays until you leave, to show what is new.
  const [isNew] = useState(news.isUnread)
  const { title, detail, href } = describe(news)
  return (
    <Link
      href={href}
      className="-mx-2 flex items-start gap-3 rounded-xl p-2 transition-colors outline-none hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-brand-gold"
    >
      <RoomAvatar
        room={{
          kind: news.person ? "direct" : "hangout",
          photoUrl: news.person?.photoUrl ?? null,
          isOnline: false,
        }}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
        <span className="font-semibold wrap-anywhere">
          {isNew && <span className="sr-only">New: </span>}
          {title}
        </span>
        <span className="text-muted-foreground wrap-anywhere">{detail}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-2">
        <span className="text-xs text-muted-foreground tabular-nums">{formatWhen(news.at)}</span>
        {isNew && <span aria-hidden className="size-2 rounded-full bg-brand-orange" />}
      </span>
    </Link>
  )
}
