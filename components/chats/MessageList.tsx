"use client"

import type { FunctionReturnType } from "convex/server"
import { usePaginatedQuery } from "convex/react"
import Link from "next/link"
import { Fragment } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { VoiceNote } from "@/components/chats/VoiceNote"
import { ChatQuestion } from "@/components/game/ChatQuestion"
import { ChatGift } from "@/components/gifts/ChatGift"
import { PersonMenu } from "@/components/people/PersonMenu"
import { PersonAvatar } from "@/components/people/PersonPhoto"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDay, formatTime, isNewDay } from "@/lib/format-chat"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 30
/** Starts the made-up id of a message that hasn't reached the server yet. */
export const SENDING = "sending:"

export type Message = FunctionReturnType<typeof api.chats.messages>["page"][number]

interface MessageListProps {
  roomId: Id<"rooms">
  /** The person you are chatting with. Null in a community. */
  other: { userId: Id<"users">; name: string } | null
  /** Opens a question from the game. Not set when you can't play. */
  onAnswer?: (questionId: string) => void
}

export function MessageList({ roomId, other, onAnswer }: MessageListProps) {
  const isCommunity = other === null
  const { results, status, loadMore } = usePaginatedQuery(
    api.chats.messages,
    { roomId },
    { initialNumItems: PAGE_SIZE }
  )

  if (status === "LoadingFirstPage") {
    return (
      <div role="status" className="flex min-h-0 flex-1 flex-col justify-end gap-4 px-6 py-4">
        <span className="sr-only">Loading messages</span>
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-12 w-1/2 self-end" />
      </div>
    )
  }

  if (results.length === 0 && status === "Exhausted") {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Say hello</EmptyTitle>
          <EmptyDescription>
            {isCommunity
              ? "Be the first to write here. Introduce yourself and say what you're looking forward to."
              : "Ask about something on their profile."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link href="/guidelines">Community guidelines</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  const messages = results.toReversed()
  return (
    // Reversed so it opens at the latest message and stays there as new ones come in.
    <div
      tabIndex={0}
      role="region"
      aria-label="Messages"
      className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain px-6 outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-inset"
    >
      <div className="mt-auto flex flex-col gap-3 py-4">
        {status !== "Exhausted" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-center"
            disabled={status === "LoadingMore"}
            onClick={() => loadMore(PAGE_SIZE)}
          >
            {status === "LoadingMore" ? "Loading…" : "Show older messages"}
          </Button>
        )}
        <ol aria-live="polite" className="flex flex-col gap-3">
          {messages.map((message, index) => {
            const previous = messages[index - 1]
            const startsDay = isNewDay(message.sentAt, previous?.sentAt)
            return (
              <Fragment key={message._id}>
                {startsDay && (
                  <li className="py-2 text-center text-xs text-muted-foreground">
                    {formatDay(message.sentAt)}
                  </li>
                )}
                {message.card && other ? (
                  <li>
                    <ChatQuestion
                      card={message.card}
                      name={other.name}
                      onAnswer={onAnswer}
                      menu={<PersonMenu person={other} messageId={message._id} />}
                    />
                  </li>
                ) : (
                  <MessageRow
                    message={message}
                    name={other?.name}
                    showAuthor={
                      isCommunity &&
                      !message.isMine &&
                      (startsDay || previous?.author.userId !== message.author.userId)
                    }
                    isCommunity={isCommunity}
                  />
                )}
              </Fragment>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

interface MessageRowProps {
  message: Message
  /** The person you are chatting with. Not set in a community. */
  name?: string
  showAuthor: boolean
  isCommunity: boolean
}

function MessageRow({ message, name, showAuthor, isCommunity }: MessageRowProps) {
  const { author, isMine } = message
  return (
    <li className={cn("flex gap-2", isMine && "justify-end")}>
      {isCommunity && !isMine && (
        <span className="w-10 shrink-0">
          {showAuthor && <PersonAvatar url={author.photoUrl} />}
        </span>
      )}
      <div className={cn("flex max-w-[80%] min-w-0 flex-col gap-1", isMine && "items-end")}>
        {showAuthor && (
          <Link
            href={`/people/${author.userId}`}
            className="self-start rounded-sm text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-brand-gold"
          >
            {author.name}
          </Link>
        )}
        {message.gift && name ? (
          <ChatGift gift={message.gift} isMine={isMine} name={name} />
        ) : (
          <div
            className={cn(
              "max-w-full rounded-2xl px-4 py-2 text-sm break-words whitespace-pre-wrap",
              isMine ? "rounded-br-sm bg-brand-orange text-black" : "rounded-bl-sm bg-muted"
            )}
          >
            <span className="sr-only">{isMine ? "You: " : `${author.name}: `}</span>
            {message.voice ? <VoiceNote voice={message.voice} /> : message.body}
          </div>
        )}
        <span className="text-xs text-muted-foreground tabular-nums">
          {message._id.startsWith(SENDING) ? "Sending…" : formatTime(message.sentAt)}
        </span>
      </div>
      {!isMine && (
        <PersonMenu person={author} messageId={message._id} isInCommunity={isCommunity} />
      )}
    </li>
  )
}
