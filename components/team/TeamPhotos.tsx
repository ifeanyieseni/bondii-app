"use client"

import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { api } from "@/convex/_generated/api"
import { PersonPhoto } from "@/components/people/PersonPhoto"
import { CloseAccountDialog } from "@/components/team/CloseAccountDialog"
import { TeamEmpty, TeamLoading } from "@/components/team/TeamStates"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FieldError } from "@/components/ui/field"
import { formatWhen } from "@/lib/format-chat"
import { PHOTO_REASONS } from "@/lib/team"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

type WaitingPhoto = FunctionReturnType<typeof api.team.photos>[number]

export function TeamPhotos() {
  const photos = useMemberQuery(api.team.photos, {})

  if (photos === undefined) return <TeamLoading label="Loading photos" />
  if (photos.length === 0) {
    return <TeamEmpty title="No photos waiting" description="New photos show up here on their own." />
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {photos.map((photo) => (
        <li key={photo.storageId}>
          <PhotoCard photo={photo} />
        </li>
      ))}
    </ul>
  )
}

function PhotoCard({ photo }: { photo: WaitingPhoto }) {
  const approve = useMutation(api.team.approvePhoto)
  const reject = useMutation(api.team.rejectPhoto)
  const { run, isBusy, error } = useBusy()
  const { storageId, userId, name, age, addedAt, url } = photo

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="truncate">{name}, {age}</CardTitle>
        <CardDescription>Added {formatWhen(addedAt)}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl">
          <PersonPhoto url={url} alt={`Photo from ${name}`} sizes="400px" isPrivate />
        </div>
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-2">
        {error && <FieldError>{error}</FieldError>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={isBusy} onClick={() => run(() => approve({ storageId }))}>
            Approve
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" disabled={isBusy}>Turn down</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {PHOTO_REASONS.map(({ id, label }) => (
                <DropdownMenuItem key={id} onSelect={() => run(() => reject({ storageId, reason: id }))}>
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <CloseAccountDialog userId={userId} name={name} />
        </div>
      </CardFooter>
    </Card>
  )
}
