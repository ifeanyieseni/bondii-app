import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox"
import { Field, FieldContent, FieldError, FieldLabel } from "@/components/ui/field"

interface StateFieldProps<Input extends FieldValues, Output> {
  control: Control<Input, unknown, Output>
  name: FieldPath<Input>
  states: string[]
  labelClassName?: string
  className?: string
}

const words = (text: string) => ` ${text.toLowerCase().split(/[^a-z]+/).filter(Boolean).join(" ")}`
/** Looks at the start of each word, so "enu" finds Enugu and not Benue. */
const startsAWord = (state: string, typed: string) => words(state).includes(words(typed))

/** The state someone lives in or meets in. Typing narrows the list down. */
export function StateField<Input extends FieldValues, Output>({
  control, name, states, labelClassName, className,
}: StateFieldProps<Input, Output>) {
  const anchor = useComboboxAnchor()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor={name} className={labelClassName}>State</FieldLabel>
          <FieldContent>
            <Combobox
              items={states}
              value={field.value || null}
              onValueChange={(state) => field.onChange(state ?? "")}
              filter={startsAWord}
              autoHighlight
            >
              <div ref={anchor}>
                <ComboboxInput
                  ref={field.ref}
                  id={name}
                  onBlur={field.onBlur}
                  placeholder="Type to find a state"
                  autoComplete="off"
                  aria-invalid={fieldState.invalid}
                  className={className}
                />
              </div>
              <ComboboxContent anchor={anchor}>
                <ComboboxEmpty>No state matches that</ComboboxEmpty>
                <ComboboxList>
                  {(state: string) => <ComboboxItem key={state} value={state}>{state}</ComboboxItem>}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
            <FieldError errors={[fieldState.error]} />
          </FieldContent>
        </Field>
      )}
    />
  )
}
