"use client"

import { useMutation } from "convex/react"
import { Ban, Flag, MoreVertical, User } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { ReportDialog } from "@/components/people/ReportDialog"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FieldError } from "@/components/ui/field"
import { errorMessage } from "@/lib/error-message"

interface PersonMenuProps {
  person: { userId: Id<"users">; name: string }
  /** Set when the menu belongs to one message. */
  messageId?: Id<"messages">
  /** The page stays useful after a block, and the profile is one step away. */
  isInCommunity?: boolean
}

export function PersonMenu({ person, messageId, isInCommunity = false }: PersonMenuProps) {
  const router = useRouter()
  const block = useMutation(api.safety.block)
  const [open, setOpen] = useState<"report" | "block" | null>(null)
  const [isBlocking, setIsBlocking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleBlock = async () => {
    setIsBlocking(true)
    setError(null)
    try {
      await block({ userId: person.userId })
      setOpen(null)
      if (!isInCommunity) router.replace("/blocked")
    } catch (problem) {
      setError(errorMessage(problem))
    } finally {
      setIsBlocking(false)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size={messageId ? "icon-sm" : "icon-lg"}
            aria-label={
              messageId ? `Options for ${person.name}'s message` : `Options for ${person.name}`
            }
          >
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {isInCommunity && (
            <DropdownMenuItem asChild>
              <Link href={`/people/${person.userId}`}>
                <User />
                View profile
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setOpen("report")}>
            <Flag />
            {messageId ? "Report message" : "Report"}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setOpen("block")}>
            <Ban />
            Block {person.name}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {open === "report" && (
        <ReportDialog person={person} messageId={messageId} onClose={() => setOpen(null)} />
      )}

      <AlertDialog
        open={open === "block"}
        onOpenChange={(isOpen) => !isOpen && !isBlocking && setOpen(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block {person.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              You won&apos;t see each other&apos;s profiles or messages, and your chat goes away.
              They aren&apos;t told. You can undo this from the menu.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && <FieldError>{error}</FieldError>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBlocking}>Cancel</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={isBlocking} onClick={handleBlock}>
              {isBlocking ? "Blocking…" : "Block"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
