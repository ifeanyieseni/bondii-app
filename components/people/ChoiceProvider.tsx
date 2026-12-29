"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { createContext, useContext, useMemo, useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { LikeOffer, useLikeOffer } from "@/components/notifications/LikeOffer"
import {
  Popup,
  PopupContent,
  PopupDescription,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from "@/components/popup/Popup"
import { Button } from "@/components/ui/button"
import { errorMessage } from "@/lib/error-message"

interface Person {
  userId: Id<"users">
  name: string
}
type Choose = (person: Person, choice: "like" | "pass" | "none") => Promise<void>

const ChoiceContext = createContext<Choose | null>(null)

/** Like, pass or undo, from any screen. */
export function useChoose() {
  const choose = useContext(ChoiceContext)
  if (choose === null) throw new Error("useChoose needs a ChoiceProvider")
  return choose
}

type Outcome = { name: string; roomId: Id<"rooms"> } | { error: string }

/**
 * Sits above every screen because the card you tap disappears as soon as you
 * answer, and the news that you both like each other has to outlive it.
 */
export function ChoiceProvider({ children }: { children: React.ReactNode }) {
  const send = useMutation(api.people.choose)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const { canOffer, turnOn, remember } = useLikeOffer()
  const [likedName, setLikedName] = useState("")
  const [isOffering, setIsOffering] = useState(false)

  const choose = useMemo<Choose>(
    () => async (person, choice) => {
      try {
        const roomId = await send({ userId: person.userId, choice })
        if (roomId === null) {
          if (choice === "like" && canOffer) {
            setLikedName(person.name)
            setIsOffering(true)
          }
          return
        }
        setOutcome({ name: person.name, roomId })
      } catch (error) {
        setOutcome({ error: errorMessage(error) })
      }
      setIsOpen(true)
    },
    [send, canOffer]
  )
  const match = outcome && "roomId" in outcome ? outcome : null

  return (
    <ChoiceContext value={choose}>
      {children}
      <Popup open={isOpen} onOpenChange={setIsOpen}>
        <PopupContent>
          <PopupHeader>
            <PopupTitle>
              {match ? `You and ${match.name} like each other` : "That didn't go through"}
            </PopupTitle>
            <PopupDescription>
              {match ? "You can chat now." : outcome && "error" in outcome && outcome.error}
            </PopupDescription>
          </PopupHeader>
          <PopupFooter>
            <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
              {match ? "Later" : "Close"}
            </Button>
            {match && (
              <Button asChild>
                <Link href={`/chats/${match.roomId}`} onClick={() => setIsOpen(false)}>
                  Say hello
                </Link>
              </Button>
            )}
          </PopupFooter>
        </PopupContent>
      </Popup>
      <LikeOffer
        name={likedName}
        isOpen={isOffering && !isOpen} // The news of a match goes first.
        onClose={() => {
          setIsOffering(false)
          remember()
        }}
        turnOn={turnOn}
      />
    </ChoiceContext>
  )
}
