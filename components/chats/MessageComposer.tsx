"use client"

import { insertAtTop, useMutation } from "convex/react"
import type { OptimisticUpdate } from "convex/browser"
import type { FunctionArgs } from "convex/server"
import { Mic, SendHorizontal } from "lucide-react"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { flushSync } from "react-dom"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { EmojiPicker } from "@/components/chats/EmojiPicker"
import { SENDING } from "@/components/chats/MessageList"
import { VoiceRecorder } from "@/components/chats/VoiceRecorder"
import { SendGift } from "@/components/gifts/SendGift"
import { FieldError } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import { MAX_MESSAGE_LENGTH } from "@/lib/chat-rules"
import { errorMessage } from "@/lib/error-message"
import { formatDay } from "@/lib/format-outing"
import { firstName } from "@/lib/people"
import { useMemberQuery } from "@/lib/use-member-query"

type Send = typeof api.chats.send

/** Shows the message at once, and takes it back if the server refuses it. */
const showAtOnce: OptimisticUpdate<FunctionArgs<Send>> = (store, { roomId, body }) => {
  const me = store.getQuery(api.users.me, {})
  if (!me?.name) return
  insertAtTop({
    paginatedQuery: api.chats.messages,
    argsToMatch: { roomId },
    localQueryStore: store,
    item: {
      _id: `${SENDING}${crypto.randomUUID()}` as Id<"messages">,
      body: body.trim(),
      sentAt: Date.now(), // Runs when a message is sent, not while drawing the page.
      isMine: true,
      voice: null,
      gift: null,
      card: null,
      author: { userId: me.userId, name: firstName(me.name), photoUrl: me.photoUrl },
    },
  })
}

const isTouch = () => window.matchMedia("(pointer: coarse)").matches

interface MessageComposerProps {
  roomId: Id<"rooms">
  name: string
  /** Voice notes and gifts are for private chats only. */
  isPrivate: boolean
  /** When voice notes open in this chat. Null once they are. */
  voiceOpensAt: number | null
}

export function MessageComposer({ roomId, name, isPrivate, voiceOpensAt }: MessageComposerProps) {
  const router = useRouter()
  useMemberQuery(api.users.me, {}) // Keeps your name and photo loaded for showAtOnce.
  const send = useMutation(api.chats.send).withOptimisticUpdate(showAtOnce)
  const input = useRef<HTMLTextAreaElement>(null)
  const [body, setBody] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [voice, setVoice] = useState<"off" | "recording" | "notYet">("off")

  const handleSend = async () => {
    const text = body.trim()
    if (!text) return
    setBody("")
    setError(null)
    input.current?.focus()
    try {
      if ((await send({ roomId, body: text })) === "closed") router.refresh()
    } catch (problem) {
      setError(errorMessage(problem))
      // Puts the words back, unless the person has started typing something else.
      setBody((current) => current || text)
    }
  }

  /** Puts it where the cursor was, and the cursor after it. */
  const handlePick = (emoji: string) => {
    const box = input.current
    if (!box || body.length + emoji.length > MAX_MESSAGE_LENGTH) return
    const at = box.selectionStart
    flushSync(() => setBody(body.slice(0, at) + emoji + body.slice(box.selectionEnd)))
    box.setSelectionRange(at + emoji.length, at + emoji.length)
  }

  const handleRecord = () => {
    setError(null)
    setVoice(voiceOpensAt === null ? "recording" : "notYet")
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
    // On a phone, Enter starts a new line and the button sends.
    if (isTouch()) return
    event.preventDefault()
    handleSend()
  }

  if (voice === "recording") {
    return (
      <div className="px-6 pt-2 pb-safe-6">
        <VoiceRecorder
          roomId={roomId}
          onDone={(problem) => {
            setVoice("off")
            setError(problem ?? null)
          }}
        />
      </div>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        handleSend()
      }}
      className="flex flex-col gap-2 px-6 pt-2 pb-safe-6"
    >
      {error && <FieldError>{error}</FieldError>}
      {voice === "notYet" && voiceOpensAt !== null && (
        <p role="status" className="text-sm text-muted-foreground">
          Voice notes open here on {formatDay(voiceOpensAt)}, to give you both time.
        </p>
      )}
      <InputGroup className="h-auto">
        <InputGroupTextarea
          ref={input}
          aria-label={`Message ${name}`}
          placeholder="Type a message"
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          className="max-h-32 min-h-0"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <InputGroupAddon align="inline-start">
          <EmojiPicker
            onPick={handlePick}
            // On a phone this would open the keyboard.
            onClosed={() => !isTouch() && input.current?.focus()}
          />
        </InputGroupAddon>
        <InputGroupAddon align="inline-end">
          {isPrivate && !body.trim() ? (
            <>
              <SendGift roomId={roomId} name={name} />
              <InputGroupButton size="icon-sm" aria-label="Record a voice note" onClick={handleRecord}>
                <Mic />
              </InputGroupButton>
            </>
          ) : (
            <InputGroupButton
              type="submit"
              variant="default"
              size="icon-sm"
              aria-label="Send message"
              disabled={!body.trim()}
            >
              <SendHorizontal />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
