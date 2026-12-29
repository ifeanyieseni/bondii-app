"use client"

import { useConvexConnectionState, useMutation } from "convex/react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { MessageComposer } from "@/components/chats/MessageComposer"
import { MessageList } from "@/components/chats/MessageList"
import { RoomAvatar } from "@/components/chats/RoomAvatar"
import { SafetyNote } from "@/components/chats/SafetyNote"
import { GameButton } from "@/components/game/GameButton"
import { GamePanel } from "@/components/game/GamePanel"
import { PersonMenu } from "@/components/people/PersonMenu"
import { BackButton } from "@/components/navigation/BackButton"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { formatMembers } from "@/lib/format-chat"
import { formatGoing } from "@/lib/format-outing"
import { clearNotices } from "@/lib/push"
import { useMemberQuery } from "@/lib/use-member-query"

export function ChatRoom({ id }: { id: string }) {
  const room = useMemberQuery(api.chats.get, { id })
  const canPlay = !!room?.personId && room.canSend
  const cards = useMemberQuery(api.game.get, canPlay ? { roomId: room.roomId } : "skip")
  // Which question the game is open on. "next" lets the game choose.
  const [game, setGame] = useState<string | null>(null)
  const { isWebSocketConnected, hasEverConnected } = useConvexConnectionState()
  useMarkRead(room?.roomId, room?.messageCount)

  if (room === undefined) {
    return (
      <main role="status" className="flex h-dvh flex-col gap-6 px-6 pt-safe-4 pb-4">
        <span className="sr-only">Loading this chat</span>
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <Skeleton className="h-6 w-1/2" />
        </div>
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-12 w-1/2 self-end" />
      </main>
    )
  }

  if (room === null) {
    return (
      <main className="flex min-h-dvh flex-col gap-4 px-6 pt-safe-4 pb-4 text-foreground">
        <BackButton fallbackHref="/chats" />
        <Empty>
          <EmptyHeader>
            <EmptyTitle>This chat isn&apos;t available</EmptyTitle>
            <EmptyDescription>
              You may have left it or blocked the person, or the link is wrong.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="outline">
              <Link href="/chats">See your chats</Link>
            </Button>
          </EmptyContent>
        </Empty>
      </main>
    )
  }

  const about = room.personId
    ? `/people/${room.personId}`
    : room.outingId
      ? `/outings/${room.outingId}`
      : `/communities/${room.roomId}`

  return (
    <main className="flex h-dvh flex-col text-foreground">
      <header className="flex items-center gap-3 px-6 pt-safe-4 pb-4">
        <BackButton fallbackHref="/chats" />
        <Link
          href={about}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl transition-colors outline-none hover:text-brand-gold focus-visible:ring-2 focus-visible:ring-brand-gold"
        >
          <RoomAvatar room={room} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <h1 className="truncate font-semibold tracking-tight">{room.name}</h1>
            <span className="truncate text-xs text-muted-foreground tabular-nums">
              {room.memberCount === null
                ? room.isPaused ? "Taking a break" : room.isOnline ? "Online now" : "See profile"
                : room.outingId
                  ? formatGoing(room.memberCount)
                  : formatMembers(room.memberCount)}
            </span>
          </span>
        </Link>
        {room.personId && <PersonMenu person={{ userId: room.personId, name: room.name }} />}
      </header>
      {hasEverConnected && !isWebSocketConnected && (
        <p role="status" className="px-6 pb-2 text-center text-xs text-muted-foreground">
          You&apos;re offline. Messages will send when you&apos;re back.
        </p>
      )}
      {room.personId && room.canSend && (
        <SafetyNote roomId={room.roomId} name={room.name} numbersOpenAt={room.numbersOpenAt} />
      )}
      {canPlay && cards !== null && <GameButton cards={cards} onOpen={() => setGame("next")} />}
      <MessageList
        roomId={room.roomId}
        other={room.personId && { userId: room.personId, name: room.name }}
        onAnswer={canPlay ? setGame : undefined}
      />
      {game !== null && canPlay && cards && (
        <GamePanel
          roomId={room.roomId}
          name={room.name}
          cards={cards}
          startWith={game === "next" ? undefined : game}
          onClose={() => setGame(null)}
        />
      )}
      {room.canSend ? (
        <MessageComposer
          roomId={room.roomId}
          name={room.name}
          isPrivate={room.kind === "direct"}
          voiceOpensAt={room.numbersOpenAt}
        />
      ) : (
        <p className="px-6 py-4 text-center text-sm text-muted-foreground">
          You can chat again when you both like each other.
        </p>
      )}
    </main>
  )
}

/** Clears the unread count while the chat is really on screen. */
function useMarkRead(roomId: Id<"rooms"> | undefined, messageCount: number | undefined) {
  const markRead = useMutation(api.chats.markRead)

  useEffect(() => {
    if (roomId === undefined) return
    const mark = () => {
      // Nothing to tell the person if this fails. The count clears next time.
      if (document.visibilityState !== "visible") return
      markRead({ roomId }).catch(console.error)
      clearNotices(roomId).catch(console.error)
    }
    mark()
    document.addEventListener("visibilitychange", mark)
    return () => document.removeEventListener("visibilitychange", mark)
  }, [roomId, messageCount, markRead])
}
