import type { FunctionReturnType } from "convex/server"
import type { api } from "@/convex/_generated/api"
import { BothAnswers } from "@/components/game/BothAnswers"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { findQuestion, LEVELS } from "@/lib/game"

type Question = NonNullable<FunctionReturnType<typeof api.chats.messages>["page"][number]["card"]>

interface ChatQuestionProps {
  card: Question
  name: string
  /** Not set when the two can't play right now. */
  onAnswer?: (questionId: string) => void
  /** Shown once there is something of theirs to report. */
  menu: React.ReactNode
}

/** A question from the game, among the messages. */
export function ChatQuestion({ card, name, onAnswer, menu }: ChatQuestionProps) {
  const question = findQuestion(card.questionId)
  if (question === undefined) return null
  const { mine, theirs, myAnswer, theirAnswer } = card
  const isRevealed = myAnswer !== null && theirAnswer !== null

  return (
    <Card size="sm" className="w-full">
      <CardHeader>
        <CardDescription>
          <Badge variant="secondary">{LEVELS[question.level].name}</Badge>
        </CardDescription>
        <CardTitle>{question.text}</CardTitle>
        {isRevealed && <CardAction>{menu}</CardAction>}
      </CardHeader>
      <CardContent>
        {isRevealed ? (
          <BothAnswers name={name} mine={myAnswer} theirs={theirAnswer} />
        ) : (
          <p className="text-muted-foreground">
            {mine !== "answered"
              ? `${name} has answered. Answer too, and you'll both see.`
              : theirs === "notReady"
                ? `You've answered. ${name} isn't ready for this one yet.`
                : `You've answered. It's ${name}'s turn.`}
          </p>
        )}
      </CardContent>
      {!isRevealed && mine !== "answered" && onAnswer && (
        <CardFooter>
          <Button type="button" size="sm" onClick={() => onAnswer(card.questionId)}>
            Answer
          </Button>
        </CardFooter>
      )}
    </Card>
  )
}
