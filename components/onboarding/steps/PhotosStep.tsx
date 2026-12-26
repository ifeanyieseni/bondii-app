"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { StepHeading } from "@/components/onboarding/StepHeading"
import { FieldError } from "@/components/ui/field"
import { Camera, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { getPhotoError, PHOTO_TYPES, readPhoto } from "@/lib/read-photo"

interface PhotosStepProps {
  photos: (string | null)[]
  onChange: React.Dispatch<React.SetStateAction<(string | null)[]>>
  onNext: () => void
  isSaving: boolean
  saveError: string | null
}

export function PhotosStep({
  photos,
  onChange,
  onNext,
  isSaving,
  saveError,
}: PhotosStepProps) {
  const [error, setError] = useState<string | null>(null)

  const handlePhotoUpload = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    const message = getPhotoError(file)
    setError(message)
    if (!message) {
      try {
        const photo = await readPhoto(file)
        onChange((current) => current.map((item, i) => (i === index ? photo : item)))
      } catch {
        setError("We couldn't read that photo. Try another one")
      }
    }
    input.value = "" // Lets the same file be picked again.
  }

  const filledCount = photos.filter(Boolean).length

  return (
    <div className="flex flex-1 flex-col gap-8">
      <StepHeading
        title="Add your pictures"
        description="We check every photo before other members can see it"
      />

      <div className="flex-1">
        <div className="grid grid-cols-2 gap-4">
          {photos.map((photo, index) => (
            <div key={index} className="aspect-square relative">
              <label
                htmlFor={`photo-upload-${index}`}
                className={cn(
                  "size-full rounded-3xl flex items-center justify-center cursor-pointer overflow-hidden transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand-gold",
                  photo 
                    ? "bg-brand-surface border-none" 
                    : "bg-white/5 border-2 border-dashed border-white/20 hover:bg-white/10 hover:border-white/40"
                )}
              >
                {photo ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- local preview, nothing to optimize */}
                    <img 
                      src={photo} 
                      alt={`Upload ${index + 1}`} 
                      className="size-full object-cover"
                    />
                    <div className="absolute bottom-3 right-3 size-8 rounded-full bg-black/60 flex items-center justify-center">
                        <Camera className="size-4 text-white" />
                    </div>
                  </>
                ) : (
                  <div className="size-8 rounded-full bg-brand-gradient flex items-center justify-center">
                    <Plus className="size-5 text-white" />
                  </div>
                )}
                
                <input
                  id={`photo-upload-${index}`}
                  aria-label={photo ? `Change photo ${index + 1}` : `Add photo ${index + 1}`}
                  disabled={isSaving}
                  type="file"
                  accept={PHOTO_TYPES}
                  className="sr-only"
                  onChange={(e) => handlePhotoUpload(index, e)}
                />
              </label>
            </div>
          ))}
        </div>
        {error && <FieldError className="pt-4 text-center">{error}</FieldError>}
      </div>

      <div className="mt-auto flex flex-col gap-3">
        {saveError && <FieldError className="text-center">{saveError}</FieldError>}
        <Button
          onClick={onNext}
          // Requiring at least 1 photo for now, adjust based on requirements
          disabled={filledCount === 0 || isSaving}
          variant="brand"
          size="xl"
        >
          {isSaving ? "Saving your profile…" : "Finish"}
        </Button>
      </div>
    </div>
  )
}
