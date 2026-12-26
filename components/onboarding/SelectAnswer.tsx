import { Controller, type Control } from "react-hook-form"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { formLabelClassName } from "@/lib/form-styles"
import type { ProfileInput, ProfileValues } from "@/lib/profile-rules"

interface SelectAnswerProps {
  control: Control<ProfileInput, unknown, ProfileValues>
  name: "gender" | "country" | "region"
  label: string
  placeholder: string
  options: readonly { id: string; label: string }[]
  onChanged?: () => void
}

/** One sign-up answer picked from a list. */
export function SelectAnswer({ control, name, label, placeholder, options, onChanged }: SelectAnswerProps) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name} className={formLabelClassName}>{label}</FieldLabel>
          <FieldContent>
            <Select
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value)
                onChanged?.()
              }}
            >
              <SelectTrigger
                ref={field.ref}
                id={name}
                aria-invalid={fieldState.invalid}
                className="w-full data-[size=default]:h-14 rounded-2xl bg-brand-surface border-none px-5 text-base text-white md:text-sm hover:bg-brand-surface focus-visible:ring-2 focus-visible:ring-brand-orange/60 data-[placeholder]:text-white/50"
              >
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
              <SelectContent position="popper" className="bg-brand-surface border-white/10 text-white">
                {options.map((option) => (
                  <SelectItem key={option.id} value={option.id}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError errors={[fieldState.error]} />
          </FieldContent>
        </Field>
      )}
    />
  )
}
