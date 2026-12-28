import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import type { api } from "@/convex/_generated/api"
import { OutingFacts } from "@/components/outings/OutingFacts"
import { OutingPicture } from "@/components/outings/OutingPicture"
import { Badge } from "@/components/ui/badge"
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { formatPrice, formatSpots } from "@/lib/format-outing"

export type Outing = FunctionReturnType<typeof api.outings.list>["page"][number]

/** Only its host and the team have seen it so far. */
export const isUnapproved = ({ status }: Pick<Outing, "status">) =>
  status === "pending" || status === "declined"

/** Where you stand with a hangout, or null when you have nothing to do with it. */
export function standingIn({ status, isHost, isGoing }: Outing) {
  if (status === "pending") return "Waiting for approval"
  if (status === "declined") return "Needs a change"
  if (status === "cancelled") return "Cancelled"
  if (status === "past") return "Happening now"
  return isHost ? "You're hosting" : isGoing ? "You're going" : null
}

export function OutingCard({ outing }: { outing: Outing }) {
  return (
    <Link href={`/outings/${outing._id}`} className="block rounded-2xl outline-none transition-transform focus-visible:ring-2 focus-visible:ring-brand-gold active:scale-[0.98] motion-reduce:transition-none">
      <Card className="transition-colors hover:bg-muted">
        {outing.imageUrl && (
          <OutingPicture url={outing.imageUrl} isPrivate={isUnapproved(outing)} />
        )}
        <CardHeader>
          <CardTitle className="break-words">{outing.title}</CardTitle>
          <CardAction>
            <Badge variant="secondary">{outing.category}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <OutingFacts outing={outing} host={outing.isHost ? undefined : outing.host.name} />
        </CardContent>
        <CardFooter className="justify-between gap-4">
          <span className="font-semibold tabular-nums">
            {standingIn(outing) ?? formatPrice(outing.priceKobo)}
          </span>
          {outing.status === "upcoming" && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatSpots(outing.spotsLeft)}
            </span>
          )}
        </CardFooter>
      </Card>
    </Link>
  )
}
