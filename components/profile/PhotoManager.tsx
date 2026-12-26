"use client"

import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { MoreVertical, Plus, Star, Trash2 } from "lucide-react"
import { api } from "@/convex/_generated/api"
import { PersonPhoto } from "@/components/people/PersonPhoto"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FieldError } from "@/components/ui/field"
import { MAX_PHOTOS } from "@/lib/profile-rules"
import { getPhotoError, PHOTO_TYPES, readPhoto } from "@/lib/read-photo"
import { uploadPhoto } from "@/lib/upload-photo"
import { useBusy } from "@/lib/use-busy"

type MyProfile = FunctionReturnType<typeof api.profiles.mine>

/** Each change here saves at once, apart from the form below it. */
export function PhotoManager({ photos, note }: { photos: MyProfile["photos"]; note: string | null }) {
  const createUploadUrl = useMutation(api.profiles.createUploadUrl)
  const addPhoto = useMutation(api.profiles.addPhoto)
  const removePhoto = useMutation(api.profiles.removePhoto)
  const makeMainPhoto = useMutation(api.profiles.makeMainPhoto)
  const { run, isBusy, error, setError } = useBusy()

  const handleAdd = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    const problem = getPhotoError(file)
    if (problem) {
      setError(problem)
    } else {
      await run(async () => {
        const storageId = await uploadPhoto(await readPhoto(file), () => createUploadUrl())
        await addPhoto({ storageId })
      })
    }
    input.value = "" // Lets the same file be picked again.
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-sm font-semibold">Photos</h2>
        <p className="text-sm text-muted-foreground">
          We check each new photo before other members can see it.
        </p>
      </div>
      {note && (
        <p role="status" className="text-sm">
          We couldn&apos;t accept your last photo. {note}. Please add another one.
        </p>
      )}
      <ul className="grid grid-cols-3 gap-3">
        {photos.map((photo, index) => {
          const name = `photo ${index + 1}`
          return (
            <li key={photo.id} className="relative aspect-[4/5] overflow-hidden rounded-2xl">
              <PersonPhoto
                url={photo.url}
                alt={`Your ${name}`}
                sizes="140px"
                isPrivate={!photo.isApproved}
              />
              {(index === 0 || !photo.isApproved) && (
                <Badge variant="secondary" className="absolute bottom-2 left-2">
                  {photo.isApproved ? "Main" : "Waiting"}
                </Badge>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    disabled={isBusy}
                    aria-label={`Options for ${name}`}
                    className="absolute top-2 right-2"
                  >
                    <MoreVertical />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {photo.isApproved && index > 0 && (
                    <DropdownMenuItem onSelect={() => run(() => makeMainPhoto({ storageId: photo.id }))}>
                      <Star />
                      Make main photo
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => run(() => removePhoto({ storageId: photo.id }))}
                  >
                    <Trash2 />
                    Remove
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          )
        })}
        {photos.length < MAX_PHOTOS && (
          <li>
            <label className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-brand-gold">
              <Plus aria-hidden className="size-5" />
              {isBusy ? "Saving…" : "Add photo"}
              <input
                type="file"
                accept={PHOTO_TYPES}
                disabled={isBusy}
                onChange={handleAdd}
                className="sr-only"
              />
            </label>
          </li>
        )}
      </ul>
      {error && <FieldError>{error}</FieldError>}
    </section>
  )
}
