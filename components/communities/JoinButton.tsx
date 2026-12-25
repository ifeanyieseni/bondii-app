"use client"

import { useMutation } from "convex/react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { errorMessage } from "@/lib/error-message"

interface JoinButtonProps {
  community: { _id: Id<"rooms">; name: string; isMember: boolean }
  size?: "sm" | "lg"
}

/** Joins and goes straight to the chat, or opens it if you're already in. */
export function JoinButton({ community, size }: JoinButtonProps) {
  const router = useRouter()
  const join = useMutation(api.communities.join)
  const [isJoining, setIsJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (community.isMember) {
    return (
      <Button asChild size={size}>
        <Link href={`/chats/${community._id}`} aria-label={`Open the ${community.name} chat`}>
          Open chat
        </Link>
      </Button>
    )
  }

  const handleJoin = async () => {
    setIsJoining(true)
    setError(null)
    try {
      await join({ roomId: community._id })
      router.push(`/chats/${community._id}`)
    } catch (problem) {
      setError(errorMessage(problem))
      setIsJoining(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        size={size}
        disabled={isJoining}
        aria-label={`Join ${community.name}`}
        onClick={handleJoin}
      >
        {isJoining ? "Joining…" : "Join"}
      </Button>
      {error && <FieldError>{error}</FieldError>}
    </div>
  )
}
