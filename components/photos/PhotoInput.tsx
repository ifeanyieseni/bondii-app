"use client"

import { getPhotoError, PHOTO_TYPES, readPhoto } from "@/lib/read-photo"

interface PhotoInputProps {
  /** Gets the photo, already made smaller. */
  onPhoto: (photo: string) => void
  /** Gets what is wrong with the file, or null when a new one is picked. */
  onError: (message: string | null) => void
  disabled?: boolean
  "aria-label"?: string
}

/** Picks one photo. Hidden, so put it inside the label people tap. */
export function PhotoInput({ onPhoto, onError, ...props }: PhotoInputProps) {
  const handleChange = async ({ currentTarget: input }: React.ChangeEvent<HTMLInputElement>) => {
    const file = input.files?.[0]
    if (!file) return
    const problem = getPhotoError(file)
    onError(problem)
    if (!problem) {
      const photo = await readPhoto(file).catch(() => null)
      if (photo === null) onError("We couldn't read that photo. Try another one")
      else onPhoto(photo)
    }
    input.value = "" // Lets the same file be picked again.
  }

  return <input {...props} type="file" accept={PHOTO_TYPES} className="sr-only" onChange={handleChange} />
}
