"use client"

import {
  Popup,
  PopupBody,
  PopupContent,
  PopupDescription,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from "@/components/popup/Popup"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { usePush } from "@/lib/push"
import { useBusy } from "@/lib/use-busy"
import { useDismissed } from "@/lib/use-dismissed"

const DAYS_BEFORE_ASKING_AGAIN = 30

/**
 * Whether to offer notifications after a like. Someone who just said no to the card on
 * Chats isn't asked again here. An iPhone without Bondii installed gets InstallPrompt instead.
 */
export function useLikeOffer() {
  const { state, turnOn } = usePush()
  const [isAsked, remember] = useDismissed("like-offer", DAYS_BEFORE_ASKING_AGAIN)
  const [isCardClosed] = useDismissed("notifications", DAYS_BEFORE_ASKING_AGAIN)
  return { canOffer: state === "off" && !isAsked && !isCardClosed, turnOn, remember }
}

interface LikeOfferProps {
  name: string
  isOpen: boolean
  onClose: () => void
  turnOn: () => Promise<void>
}

export function LikeOffer({ name, isOpen, onClose, turnOn }: LikeOfferProps) {
  const { run, isBusy, error } = useBusy()

  const handleTurnOn = async () => {
    if (await run(turnOn)) onClose()
  }

  return (
    <Popup open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>Know if {name} likes you back</PopupTitle>
          <PopupDescription>
            Get a notification for likes, matches and new messages, even when Bondii is closed.
          </PopupDescription>
        </PopupHeader>
        {error && <PopupBody><FieldError>{error}</FieldError></PopupBody>}
        <PopupFooter>
          <Button type="button" variant="outline" onClick={onClose}>Not now</Button>
          <Button type="button" disabled={isBusy} onClick={handleTurnOn}>
            {isBusy ? "Turning on…" : "Turn on"}
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
