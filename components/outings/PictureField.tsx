"use client"

import { ImagePlus, Trash2 } from "lucide-react"
import { useState } from "react"
import { OutingPicture } from "@/components/outings/OutingPicture"
import { PhotoInput } from "@/components/photos/PhotoInput"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldTitle } from "@/components/ui/field"

interface PictureFieldProps {
  /** A web address or a data URL, or null for the picture that comes with the activity. */
  picture: string | null
  onChange: (picture: string | null) => void
  disabled: boolean
}

/** Someone's own picture for a hangout, such as a flyer or a photo of the place. */
export function PictureField({ picture, onChange, disabled }: PictureFieldProps) {
  const [error, setError] = useState<string | null>(null)
  return (
    <Field data-invalid={error !== null}>
      <FieldTitle>Picture (optional)</FieldTitle>
      {picture ? (
        <>
          <div className="overflow-hidden rounded-2xl">
            <OutingPicture url={picture} alt="The picture you chose" isWhole isPrivate />
          </div>
          <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange(null)}>
            <Trash2 />
            Remove picture
          </Button>
        </>
      ) : (
        <label className="flex aspect-video cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-brand-gold">
          <ImagePlus aria-hidden className="size-5" />
          Add a picture
          <PhotoInput disabled={disabled} onPhoto={onChange} onError={setError} />
        </label>
      )}
      <FieldDescription>
        Leave phone numbers and links off it. Without one, we show a picture that fits the activity.
      </FieldDescription>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
