import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface SelectFieldProps<Input extends FieldValues, Output> {
  control: Control<Input, unknown, Output>
  name: FieldPath<Input>
  label: string
  options: readonly { id: string | number; label: string }[]
  placeholder?: string
  description?: string
  onChanged?: () => void
}

/** A labelled list to choose one answer from. Numbers stay numbers. */
export function SelectField<Input extends FieldValues, Output>({
  control, name, label, options, placeholder, description, onChanged,
}: SelectFieldProps<Input, Output>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name}>{label}</FieldLabel>
          <Select
            value={field.value === undefined ? "" : String(field.value)}
            onValueChange={(value) => {
              field.onChange(options.find(({ id }) => String(id) === value)?.id)
              onChanged?.()
            }}
          >
            <SelectTrigger ref={field.ref} id={name} aria-invalid={fieldState.invalid} className="w-full">
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent position="popper">
              {options.map((option) => (
                <SelectItem key={option.id} value={String(option.id)}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {description && <FieldDescription>{description}</FieldDescription>}
          <FieldError errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}
