"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "convex/react"
import { format } from "date-fns"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { SignUpLayout } from "@/components/onboarding/SignUpLayout"
import { CountryStep } from "@/components/onboarding/steps/CountryStep"
import { StateStep } from "@/components/onboarding/steps/StateStep"
import { ProfileStep } from "@/components/onboarding/steps/ProfileStep"
import { InterestsStep } from "@/components/onboarding/steps/InterestsStep"
import { IdealMatchStep } from "@/components/onboarding/steps/IdealMatchStep"
import { PhotosStep } from "@/components/onboarding/steps/PhotosStep"
import { profileSchema, type ProfileFormInput, type ProfileFormValues } from "@/lib/auth-schemas"
import { errorMessage } from "@/lib/error-message"
import { getDialCode } from "@/lib/locations"
import { stepBackClassName, stepForwardClassName } from "@/lib/motion"
import { ACCOUNT_STEP_COUNT, PROFILE_STEPS, TOTAL_STEPS } from "@/lib/onboarding-steps"
import { uploadPhoto } from "@/lib/upload-photo"
import { cn } from "@/lib/utils"

const PHOTO_SLOTS = 4

export function ProfileContainer() {
  const router = useRouter()
  const createUploadUrl = useMutation(api.profiles.createUploadUrl)
  const completeProfile = useMutation(api.profiles.complete)
  const [stepIndex, setStepIndex] = useState(0)
  const [stepMotion, setStepMotion] = useState(stepForwardClassName)
  const step = PROFILE_STEPS[stepIndex]

  // Every answer lives here rather than in its step, because a step unmounts
  // when you leave it and would lose what was typed.
  const profileForm = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: "", gender: "", phoneNumber: "", occupation: "" },
  })
  const [country, setCountry] = useState("")
  const [region, setRegion] = useState("")
  const [interests, setInterests] = useState<string[]>([])
  const [lookingFor, setLookingFor] = useState("")
  const [photos, setPhotos] = useState<(string | null)[]>(() => Array(PHOTO_SLOTS).fill(null))
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // Photos already sent, so trying again doesn't send them twice.
  const uploaded = useRef(new Map<string, Id<"_storage">>())

  // A long step leaves the page scrolled, which would hide the next heading.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [stepIndex])

  const goNext = () => {
    setStepMotion(stepForwardClassName)
    setStepIndex((index) => Math.min(index + 1, PROFILE_STEPS.length - 1))
  }
  const goBack = () => {
    setStepMotion(stepBackClassName)
    setStepIndex((index) => Math.max(index - 1, 0))
  }

  const handleCountrySelect = (selected: string) => {
    if (selected !== country) {
      setCountry(selected)
      setRegion("")
    }
    goNext()
  }

  const handleRegionSelect = (selected: string) => {
    setRegion(selected)
    goNext()
  }

  const handleFinish = async () => {
    setIsSaving(true)
    setSaveError(null)
    try {
      const { fullName, dob, gender, phoneNumber, occupation, photo } = profileForm.getValues()
      const chosen = new Set([photo, ...photos].filter((item) => typeof item === "string"))
      const photoIds: Id<"_storage">[] = []
      for (const source of chosen) {
        const id = uploaded.current.get(source) ?? (await uploadPhoto(source, () => createUploadUrl()))
        uploaded.current.set(source, id)
        photoIds.push(id)
      }
      await completeProfile({
        fullName,
        birthDate: format(dob, "yyyy-MM-dd"),
        gender,
        phoneNumber,
        occupation,
        country,
        region,
        interests,
        lookingFor,
        photoIds,
      })
      router.replace("/dashboard")
    } catch (error) {
      setSaveError(errorMessage(error))
      setIsSaving(false)
    }
  }

  return (
    <SignUpLayout
      currentStep={ACCOUNT_STEP_COUNT + stepIndex + 1}
      totalSteps={TOTAL_STEPS}
      onBack={stepIndex === 0 || isSaving ? undefined : goBack}
    >
      <div key={step} className={cn("flex flex-1 flex-col", stepMotion)}>
      {step === "country" && (
        <CountryStep selectedCountry={country} onSelect={handleCountrySelect} />
      )}
      {step === "state" && (
        <StateStep country={country} selectedState={region} onSelect={handleRegionSelect} />
      )}
      {step === "profile" && (
        <ProfileStep form={profileForm} dialCode={getDialCode(country)} onNext={goNext} />
      )}
      {step === "interests" && (
        <InterestsStep selected={interests} onChange={setInterests} onNext={goNext} />
      )}
      {step === "ideal-match" && (
        <IdealMatchStep selected={lookingFor} onChange={setLookingFor} onNext={goNext} />
      )}
      {step === "photos" && (
        <PhotosStep
          photos={photos}
          onChange={setPhotos}
          onNext={handleFinish}
          isSaving={isSaving}
          saveError={saveError}
        />
      )}
      </div>
    </SignUpLayout>
  )
}
