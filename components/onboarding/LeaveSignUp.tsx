import { useAuthActions } from "@convex-dev/auth/react"
import { useState } from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface LeaveSignUpProps {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}

/** The account exists before the first question, so going back from there means signing out. */
export function LeaveSignUp({ isOpen, onOpenChange }: LeaveSignUpProps) {
  const { signOut } = useAuthActions()
  const [isLeaving, setIsLeaving] = useState(false)

  const handleLeave = async () => {
    setIsLeaving(true)
    try {
      await signOut()
    } finally {
      window.location.replace("/")
    }
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave for now?</AlertDialogTitle>
          <AlertDialogDescription>
            Your account is ready, and only your profile is left. We&apos;ll sign you out. Log in
            with the same email to finish it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLeaving}>Keep going</AlertDialogCancel>
          <AlertDialogAction
            disabled={isLeaving}
            onClick={(event) => {
              event.preventDefault() // Stays open until the page changes.
              void handleLeave()
            }}
          >
            {isLeaving ? "Leaving…" : "Leave"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
