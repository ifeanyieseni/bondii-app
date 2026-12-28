"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { BothAnswers } from "@/components/game/BothAnswers"
import { LevelPicker } from "@/components/game/LevelPicker"
import { QuestionForm } from "@/components/game/QuestionForm"
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupDescription,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from "@/components/popup/Popup"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  findQuestion,
  highestLevel,
  isAhead,
  LEVELS,
  nextCard,
  QUESTIONS,
  xpOf,
  type GameCard,
} from "@/lib/game"

interface GamePanelProps {
  roomId: Id<"rooms">
  name: string
  cards: GameCard[]
  /** The question to open with, when someone tapped one in the chat. */
  startWith?: string
  onClose: () => void
}

/** What came of your answer. The question stays on screen until you move on. */
interface Result {
  mine: string
  theirs: string | null // Null while the other person still has to answer
  levelBefore: number
}

export function GamePanel({ roomId, name, cards, startWith, onClose }: GamePanelProps) {
  const router = useRouter()
  const sendAnswer = useMutation(api.game.answer)
  const [setAside, setSetAside] = useState<string[]>([]) // "Not ready yet" comes back next time
  // Kept here, so the question doesn't change under someone's fingers as the other person plays.
  const [questionId, setQuestionId] = useState<string | undefined>(
    () => startWith ?? nextCard(cards, [])?.id
  )
  const [result, setResult] = useState<Result | null>(null)

  const xp = xpOf(cards)
  const card = cards.find(({ id }) => id === questionId)
  const question = questionId === undefined ? undefined : findQuestion(questionId)

  const show = (next: GameCard | undefined) => {
    setQuestionId(next?.id)
    setResult(null)
  }

  const handleAnswer = async (answer: string | null) => {
    if (questionId === undefined) return
    const levelBefore = highestLevel(xp)
    const outcome = await sendAnswer({ roomId, questionId, answer })
    if (outcome.status === "closed") return router.refresh()
    if (outcome.status === "notReady") {
      const skipped = [...setAside, questionId]
      setSetAside(skipped)
      return show(nextCard(cards, skipped, question?.level) ?? nextCard(cards, skipped))
    }
    setResult({
      mine: answer?.trim() ?? "",
      theirs: outcome.status === "revealed" ? outcome.theirs : null,
      levelBefore,
    })
  }

  const progress = (
    <LevelPicker
      cards={cards}
      level={question?.level}
      onChange={(level) => show(nextCard(cards, setAside, level) ?? nextCard(cards, [], level))}
    />
  )

  return (
    <Popup open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>Question game</PopupTitle>
          <PopupDescription>Start light, then get to what really matters.</PopupDescription>
        </PopupHeader>
        {result && question ? (
          <>
            <PopupBody>
              {progress}
              <div
                role="status"
                className="flex animate-in flex-col gap-4 duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] fade-in-0 slide-in-from-bottom-2 motion-reduce:slide-in-from-bottom-0"
              >
                <h3 className="text-lg font-semibold tracking-tight text-balance">{question.text}</h3>
                {result.theirs !== null ? (
                  <>
                    <BothAnswers name={name} mine={result.mine} theirs={result.theirs} />
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>+{LEVELS[question.level].xp} XP</Badge>
                      {highestLevel(xp) > result.levelBefore && (
                        <p className="text-sm font-medium">{LEVELS[highestLevel(xp)].name} is now open</p>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {card?.theirs === "answered"
                      ? `${name} has just answered. Both answers are in your chat.`
                      : `Locked in. You'll both see the answers once ${name} answers too.`}
                  </p>
                )}
              </div>
            </PopupBody>
            <PopupFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Talk about it
              </Button>
              <Button type="button" onClick={() => show(nextCard(cards, setAside))}>
                Next question
              </Button>
            </PopupFooter>
          </>
        ) : card ? (
          <QuestionForm key={card.id} card={card} name={name} onAnswer={handleAnswer}>
            {progress}
          </QuestionForm>
        ) : (
          <NothingLeft cards={cards} name={name} onClose={onClose}>
            {progress}
          </NothingLeft>
        )}
      </PopupContent>
    </Popup>
  )
}

interface NothingLeftProps {
  cards: GameCard[]
  name: string
  children: React.ReactNode
  onClose: () => void
}

function NothingLeft({ cards, name, children, onClose }: NothingLeftProps) {
  const isFinished = cards.every(({ mine, theirs }) => mine === "answered" && theirs === "answered")
  // "Not ready yet" is the only other reason to run out of cards.
  const isTheirTurn = isAhead(cards) || !cards.some(({ mine }) => mine === "notReady")
  const [title, text] = isFinished
    ? [
        `You've answered all ${QUESTIONS.length} together`,
        `Not many couples have talked about this much. Maybe it's time to spend a day out with ${name}.`,
      ]
    : isTheirTurn
      ? [`It's ${name}'s turn`, `Your answers are waiting for ${name}. The next cards open after that.`]
      : ["That's all for now", "Questions you weren't ready for come back next time you open the game."]
  return (
    <>
      <PopupBody>
        {children}
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold tracking-tight text-balance">{title}</h3>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </PopupBody>
      <PopupFooter>
        <Button type="button" variant={isFinished ? "outline" : "default"} onClick={onClose}>
          Back to the chat
        </Button>
        {isFinished && (
          <Button asChild>
            <Link href="/group?show=outings">See hangouts</Link>
          </Button>
        )}
      </PopupFooter>
    </>
  )
}
