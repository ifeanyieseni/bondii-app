"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { useForm, useWatch, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "convex/react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { LeaveSignUp } from "@/components/onboarding/LeaveSignUp"
import { SignUpLayout } from "@/components/onboarding/SignUpLayout"
import { AboutStep } from "@/components/onboarding/steps/AboutStep"
import { MatchStep } from "@/components/onboarding/steps/MatchStep"
import { PlaceStep } from "@/components/onboarding/steps/PlaceStep"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { errorMessage } from "@/lib/error-message"
import { stepBackClassName, stepForwardClassName } from "@/lib/motion"
import { ACCOUNT_STEP_COUNT, PROFILE_STEPS, TOTAL_STEPS } from "@/lib/onboarding-steps"
import { clearDraft, readDraft, saveDraft } from "@/lib/profile-draft"
import { profileRules, type ProfileInput, type ProfileValues } from "@/lib/profile-rules"
import { uploadPhoto } from "@/lib/upload-photo"
import { cn } from "@/lib/utils"

const STEP_FIELDS = {
  about: ["fullName", "birthDate", "gender"],
  place: ["country", "region"],
  match: ["lookingFor"],
} as const

const never = () => () => {}

export function ProfileContainer({ userId }: { userId: string }) {
  // The saved answers are only in the browser, so the server can't show the form yet.
  const isBrowser = useSyncExternalStore(never, () => true, () => false)
  if (isBrowser) return <ProfileSteps userId={userId} />
  return (
    <SignUpLayout currentStep={ACCOUNT_STEP_COUNT + 1} totalSteps={TOTAL_STEPS}>
      <div role="status" className="flex flex-col gap-5">
        <span className="sr-only">Loading the questions</span>
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-14 rounded-2xl" />
        <Skeleton className="h-14 rounded-2xl" />
      </div>
    </SignUpLayout>
  )
}

function ProfileSteps({ userId }: { userId: string }) {
  const router = useRouter()
  const createUploadUrl = useMutation(api.profiles.createUploadUrl)
  const completeProfile = useMutation(api.profiles.complete)
  const [draft] = useState(() => readDraft(userId))
  const [stepIndex, setStepIndex] = useState(draft.stepIndex)
  const [stepMotion, setStepMotion] = useState(stepForwardClassName)
  const step = PROFILE_STEPS[stepIndex]
  const isLast = stepIndex === PROFILE_STEPS.length - 1

  // Every answer lives here rather than in its step, because a step unmounts
  // when you leave it and would lose what was typed.
  const form = useForm<ProfileInput, unknown, ProfileValues>({
    resolver: zodResolver(profileRules),
    defaultValues: { fullName: "", birthDate: "", country: "Nigeria", region: "", interests: [], lookingFor: [], ...draft.answers },
  })
  const answers = useWatch({ control: form.control })
  const [photo, setPhoto] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // The photo already sent, so trying again doesn't send it twice.
  const uploaded = useRef<{ source: string; id: Id<"_storage"> } | null>(null)

  // Set once the profile is saved. The form still updates after that, and must not be kept again.
  const isDone = useRef(false)

  // A refresh carries on from here.
  useEffect(() => {
    if (isDone.current) return
    saveDraft(userId, { stepIndex, answers: answers as Partial<ProfileInput> })
  }, [userId, stepIndex, answers])

  // A long step leaves the page scrolled, which would hide the next heading.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [stepIndex])

  const finish = async (values: ProfileValues) => {
    if (photo === null) return
    setIsSaving(true)
    setSaveError(null)
    try {
      if (uploaded.current?.source !== photo) {
        uploaded.current = { source: photo, id: await uploadPhoto(photo, () => createUploadUrl()) }
      }
      await completeProfile({ ...values, photoIds: [uploaded.current.id] })
      isDone.current = true
      clearDraft(userId)
      router.replace("/dashboard")
    } catch (error) {
      setSaveError(errorMessage(error))
      setIsSaving(false)
    }
  }

  const goNext = () => {
    setStepMotion(stepForwardClassName)
    setStepIndex(stepIndex + 1)
  }
  // Every submit checks the whole form, so later steps still have empty answers.
  const handleProblems = (errors: FieldErrors<ProfileInput>) => {
    const first = PROFILE_STEPS.findIndex((name) => STEP_FIELDS[name].some((field) => errors[field]))
    if (first <= stepIndex) {
      setStepIndex(Math.max(first, 0))
      return
    }
    form.clearErrors()
    goNext()
  }
  const goBack = () => {
    if (stepIndex === 0) {
      setIsLeaving(true)
      return
    }
    setStepMotion(stepBackClassName)
    setStepIndex(stepIndex - 1)
  }

  return (
    <SignUpLayout
      currentStep={ACCOUNT_STEP_COUNT + stepIndex + 1}
      totalSteps={TOTAL_STEPS}
      onBack={isSaving ? undefined : goBack}
    >
      <LeaveSignUp isOpen={isLeaving} onOpenChange={setIsLeaving} />
      <form
        key={step}
        noValidate
        onSubmit={(event) => form.handleSubmit(isLast ? finish : goNext, handleProblems)(event)}
        className={cn("flex flex-1 flex-col gap-8", stepMotion)}
      >
        {step === "about" && <AboutStep form={form} />}
        {step === "place" && <PlaceStep form={form} />}
        {step === "match" && (
          <MatchStep form={form} photo={photo} onPhoto={setPhoto} isSaving={isSaving} />
        )}
        <div className="mt-auto flex flex-col gap-3">
          {saveError && <FieldError className="text-center">{saveError}</FieldError>}
          <Button
            type="submit"
            variant="brand"
            size="xl"
            className="w-full"
            disabled={isSaving || (isLast && (photo === null || !answers.lookingFor?.length))}
          >
            {isSaving ? "Saving your profile…" : isLast ? "Finish" : "Continue"}
          </Button>
        </div>
      </form>
    </SignUpLayout>
  )
}
