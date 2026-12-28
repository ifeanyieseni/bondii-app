"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { addDays, format, parseISO } from "date-fns"
import { CalendarIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Controller, useForm, type Control } from "react-hook-form"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { SelectField } from "@/components/form/SelectField"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { inlineLinkClassName } from "@/lib/form-styles"
import {
  ACTIVITIES,
  formatStart,
  GROUP_SIZES,
  LENGTHS,
  MAX_PLAN,
  MAX_TITLE,
  outingRules,
  START_TIMES,
  STATES,
  toOutingInput,
  type OutingInput,
  type OutingValues,
} from "@/lib/outing-rules"
import { useBusy } from "@/lib/use-busy"
import { useMemberQuery } from "@/lib/use-member-query"

const sameName = (names: string[]) => names.map((name) => ({ id: name, label: name }))
const MONTHS_AHEAD = 90

type Outing = FunctionReturnType<typeof api.outings.get>

/** Plans a new hangout, or changes one the team turned down. */
export function OutingForm({ changeId }: { changeId?: string }) {
  const profile = useMemberQuery(api.profiles.mine, {})
  const outing = useMemberQuery(api.outings.get, changeId ? { id: changeId } : "skip")

  if (profile === undefined || (changeId && outing === undefined)) {
    return (
      <div role="status" className="flex flex-col gap-6">
        <span className="sr-only">Loading</span>
        <Skeleton className="h-9" />
        <Skeleton className="h-9" />
        <Skeleton className="h-24" />
        <Skeleton className="h-9" />
      </div>
    )
  }
  if (!profile.photos.some(({ isApproved }) => isApproved)) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Your photo comes first</EmptyTitle>
          <EmptyDescription>
            People like to see who they are meeting. You can plan a hangout as soon as we have
            approved one of your photos.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/profile">See your photos</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }
  if (changeId && !(outing?.isHost && outing.status === "declined")) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>This hangout can&apos;t be changed</EmptyTitle>
          <EmptyDescription>
            What people join is what we approved. To change the plan, cancel it and make a new one.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/group?show=outings">See your hangouts</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }
  return <Form outing={outing ?? null} region={STATES.includes(profile.region) ? profile.region : ""} />
}

/** Starts from what was saved when the page opened, so live updates never overwrite typing. */
function Form({ outing, region }: { outing: Outing; region: string }) {
  const router = useRouter()
  const propose = useMutation(api.outings.propose)
  const { run, isBusy, error } = useBusy()
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OutingInput, unknown, OutingValues>({
    resolver: zodResolver(outingRules),
    defaultValues: outing
      ? toOutingInput(outing)
      : { category: "", title: "", description: "", date: "", time: "", region, area: "", meetingPoint: "" },
  })

  const onSubmit = async (values: OutingValues) => {
    await run(async () => {
      const id: Id<"outings"> = await propose({ ...values, id: outing?._id })
      router.replace(`/outings/${id}`)
    })
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <SelectField
        control={control}
        name="category"
        label="Activity"
        placeholder="Choose an activity"
        options={sameName(ACTIVITIES.map(({ name }) => name))}
      />
      <Field data-invalid={!!errors.title}>
        <FieldLabel htmlFor="title">Name</FieldLabel>
        <Input
          {...register("title")}
          id="title"
          maxLength={MAX_TITLE}
          placeholder="Such as Movie night in Yaba"
          aria-invalid={!!errors.title}
        />
        <FieldError errors={[errors.title]} />
      </Field>
      <Field data-invalid={!!errors.description}>
        <FieldLabel htmlFor="description">The plan</FieldLabel>
        <Textarea
          {...register("description")}
          id="description"
          rows={4}
          maxLength={MAX_PLAN}
          placeholder="What you'll do, and what to bring"
          aria-invalid={!!errors.description}
        />
        <FieldDescription>
          Joining is free. If people pay for their own ticket or food, say about how much.
        </FieldDescription>
        <FieldError errors={[errors.description]} />
      </Field>

      <DateField control={control} />
      <div className="grid grid-cols-2 items-start gap-4">
        <SelectField
          control={control}
          name="time"
          label="Starts"
          placeholder="Time"
          options={START_TIMES.map((time) => ({ id: time, label: formatStart(time) }))}
        />
        <SelectField
          control={control}
          name="hours"
          label="Lasts"
          placeholder="Hours"
          options={LENGTHS.map((hours) => ({ id: hours, label: hours === 1 ? "1 hour" : `${hours} hours` }))}
        />
      </div>

      <SelectField
        control={control}
        name="region"
        label="State"
        placeholder="Choose the state"
        options={sameName(STATES)}
      />
      <Field data-invalid={!!errors.area}>
        <FieldLabel htmlFor="area">Area</FieldLabel>
        <Input {...register("area")} id="area" placeholder="Such as Yaba" aria-invalid={!!errors.area} />
        <FieldDescription>Every member can see this.</FieldDescription>
        <FieldError errors={[errors.area]} />
      </Field>
      <Field data-invalid={!!errors.meetingPoint}>
        <FieldLabel htmlFor="meetingPoint">Meeting point</FieldLabel>
        <Input
          {...register("meetingPoint")}
          id="meetingPoint"
          placeholder="The place, its address, and where to wait"
          aria-invalid={!!errors.meetingPoint}
        />
        <FieldDescription>
          Only people who join see this. Choose a busy public place, never a home.
        </FieldDescription>
        <FieldError errors={[errors.meetingPoint]} />
      </Field>
      <SelectField
        control={control}
        name="groupSize"
        label="Group size"
        placeholder="How many people"
        description="Counting you."
        options={GROUP_SIZES.map((size) => ({ id: size, label: `${size} people` }))}
      />

      <div className="flex flex-col gap-3">
        {error && <FieldError>{error}</FieldError>}
        <Button type="submit" variant="brand" size="xl" className="w-full" disabled={isBusy}>
          {isBusy ? "Sending…" : "Send for approval"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          We check it against the{" "}
          <Link href="/guidelines" className={inlineLinkClassName}>community guidelines</Link>{" "}
          before anyone else sees it.
        </p>
      </div>
    </form>
  )
}

function DateField({ control }: { control: Control<OutingInput, unknown, OutingValues> }) {
  const [isOpen, setIsOpen] = useState(false)
  const [days] = useState(() => ({
    first: addDays(new Date(), 1),
    last: addDays(new Date(), MONTHS_AHEAD),
  }))
  return (
    <Controller
      control={control}
      name="date"
      render={({ field, fieldState }) => {
        const chosen = field.value ? parseISO(field.value) : undefined
        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="date">Date</FieldLabel>
            <Popover open={isOpen} onOpenChange={setIsOpen}>
              <PopoverTrigger asChild>
                <Button
                  ref={field.ref}
                  id="date"
                  type="button"
                  variant="outline"
                  aria-invalid={fieldState.invalid}
                  className="w-full justify-start font-normal"
                >
                  <CalendarIcon />
                  {chosen ? format(chosen, "EEEE d MMMM yyyy") : "Choose a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  startMonth={days.first}
                  endMonth={days.last}
                  defaultMonth={chosen ?? days.first}
                  disabled={{ before: days.first, after: days.last }}
                  selected={chosen}
                  onSelect={(date) => {
                    if (!date) return
                    field.onChange(format(date, "yyyy-MM-dd"))
                    setIsOpen(false)
                  }}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
            <FieldError errors={[fieldState.error]} />
          </Field>
        )
      }}
    />
  )
}
