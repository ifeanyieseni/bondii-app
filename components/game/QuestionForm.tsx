"use client"

import { useId, useState } from "react"
import { PopupBody, PopupFooter } from "@/components/popup/Popup"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { findQuestion, MAX_ANSWER_LENGTH, type GameCard } from "@/lib/game"
import { useBusy } from "@/lib/use-busy"

interface QuestionFormProps {
  card: GameCard
  name: string
  /** What sits above the question. */
  children: React.ReactNode
  /** Null means "not ready yet". */
  onAnswer: (answer: string | null) => Promise<void>
}

export function QuestionForm({ card, name, children, onAnswer }: QuestionFormProps) {
  const id = useId()
  const [answer, setAnswer] = useState("")
  const { run, isBusy, error } = useBusy()
  const question = findQuestion(card.id)!
  const status =
    card.theirs === "answered"
      ? `${name} has answered this one.`
      : card.theirs === "notReady"
        ? `${name} isn't ready for this one yet. You can still answer.`
        : null

  return (
    <>
      <PopupBody>
        {children}
        <form
          id={`${id}-form`}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            run(() => onAnswer(answer))
          }}
        >
          <div className="flex flex-col gap-1">
            <h3 id={`${id}-question`} className="text-lg font-semibold tracking-tight text-balance">
              {question.text}
            </h3>
            {[question.hint, status].map(
              (line) => line && <p key={line} className="text-sm text-muted-foreground">{line}</p>
            )}
          </div>
          {question.options ? (
            <ToggleGroup
              type="single"
              variant="outline"
              size="lg"
              orientation="vertical"
              aria-labelledby={`${id}-question`}
              className="w-full"
              value={answer}
              onValueChange={(value) => value && setAnswer(value)}
            >
              {question.options.map((option) => (
                <ToggleGroupItem
                  key={option}
                  value={option}
                  className="data-[state=on]:border-brand-gold"
                >
                  {option}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          ) : (
            <Textarea
              aria-labelledby={`${id}-question`}
              placeholder="Write your answer"
              value={answer}
              maxLength={MAX_ANSWER_LENGTH}
              onChange={(event) => setAnswer(event.target.value)}
            />
          )}
          <p className="text-xs text-muted-foreground">
            {name} sees this only after answering too. You can&apos;t change it later.
          </p>
          {error && <FieldError>{error}</FieldError>}
        </form>
      </PopupBody>
      <PopupFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={() => run(() => onAnswer(null))}
        >
          Not ready yet
        </Button>
        <Button type="submit" form={`${id}-form`} disabled={isBusy || !answer.trim()}>
          {isBusy ? "Saving…" : "Lock in my answer"}
        </Button>
      </PopupFooter>
    </>
  )
}
