"use client"

import { Search } from "lucide-react"
import type { FunctionReturnType } from "convex/server"
import Link from "next/link"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import { RoomAvatar } from "@/components/chats/RoomAvatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Skeleton } from "@/components/ui/skeleton"
import { formatWhen } from "@/lib/format-chat"
import { revealClassName } from "@/lib/motion"
import { useMemberQuery } from "@/lib/use-member-query"
import { useUrlChoice } from "@/lib/use-url-choice"
import { cn } from "@/lib/utils"

const FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "group", label: "Groups" },
  { id: "direct", label: "People" },
] as const

type Chat = FunctionReturnType<typeof api.chats.list>[number]

/** Which chats each filter keeps. */
const FITS: Record<(typeof FILTERS)[number]["id"], (chat: Chat) => boolean> = {
  all: () => true,
  unread: (chat) => chat.unread > 0,
  group: (chat) => chat.kind !== "direct",
  direct: (chat) => chat.kind === "direct",
}

export function ChatList() {
  const chats = useMemberQuery(api.chats.list, {})
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useUrlChoice("show", FILTERS.map(({ id }) => id))

  if (chats === undefined) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <span className="sr-only">Loading chats</span>
        <Skeleton className="h-9 rounded-full" />
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-full" />
            <Skeleton className="h-10 flex-1" />
          </div>
        ))}
      </div>
    )
  }

  if (chats.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No chats yet</EmptyTitle>
          <EmptyDescription>
            Join a community to start talking. A private chat opens when you and someone else like
            each other.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link href="/group">Join a community</Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  const words = search.trim().toLowerCase()
  const shown = chats.filter((chat) => chat.name.toLowerCase().includes(words) && FITS[filter](chat))
  const handleClear = () => {
    setSearch("")
    setFilter("all")
  }

  return (
    <div className={cn("flex flex-col gap-4", revealClassName)}>
      <InputGroup>
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label="Search chats by name"
          placeholder="Search by name"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </InputGroup>
      <div role="group" aria-label="Which chats to show" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <Button
            key={item.id}
            type="button"
            size="sm"
            variant={item.id === filter ? "default" : "outline"}
            aria-pressed={item.id === filter}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      {shown.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Nothing here</EmptyTitle>
            <EmptyDescription>No chat fits that search.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="outline" onClick={handleClear}>Show all chats</Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-1">
          {shown.map((chat) => (
            <li key={chat.roomId}>
              <Link
                href={`/chats/${chat.roomId}`}
                className="-mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors outline-none hover:bg-muted active:bg-muted focus-visible:ring-2 focus-visible:ring-brand-gold"
              >
                <RoomAvatar room={chat} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-semibold">
                    {chat.name}
                    {chat.isOnline && <span className="sr-only">, online now</span>}
                  </span>
                  <span
                    className={cn(
                      "truncate text-sm",
                      chat.unread > 0 ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {chat.preview ?? "No messages yet"}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {chat.lastMessageAt !== null && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatWhen(chat.lastMessageAt)}
                    </span>
                  )}
                  {chat.unread > 0 && (
                    <Badge variant="default">
                      <span className="tabular-nums">{chat.unread > 99 ? "99+" : chat.unread}</span>
                      <span className="sr-only">unread</span>
                    </Badge>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
