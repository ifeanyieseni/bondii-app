import type { FunctionReturnType } from "convex/server"
import Image from "next/image"
import Link from "next/link"
import type { api } from "@/convex/_generated/api"
import { OutingFacts } from "@/components/outings/OutingFacts"
import { Badge } from "@/components/ui/badge"
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { formatPrice, formatSpots } from "@/lib/format-outing"

export type Outing = FunctionReturnType<typeof api.outings.list>["page"][number]

export function OutingCard({ outing }: { outing: Outing }) {
  return (
    <Link href={`/outings/${outing._id}`} className="block rounded-2xl outline-none transition-transform focus-visible:ring-2 focus-visible:ring-brand-gold active:scale-[0.98] motion-reduce:transition-none">
      <Card className="transition-colors hover:bg-muted">
        {outing.imageUrl && (
          <Image
            src={outing.imageUrl}
            alt=""
            width={800}
            height={450}
            sizes="(max-width: 448px) 100vw, 448px"
            className="aspect-video w-full object-cover"
          />
        )}
        <CardHeader>
          <CardTitle className="break-words">{outing.title}</CardTitle>
          <CardAction>
            <Badge variant="secondary">{outing.category}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <OutingFacts outing={outing} />
        </CardContent>
        <CardFooter className="justify-between gap-4">
          <span className="font-semibold tabular-nums">{formatPrice(outing.priceKobo)}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatSpots(outing.spotsLeft)}
          </span>
        </CardFooter>
      </Card>
    </Link>
  )
}
