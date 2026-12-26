"use client"

import { InstallSteps } from "@/components/install/InstallSteps"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldError } from "@/components/ui/field"
import { useInstall } from "@/lib/install"
import { useBusy } from "@/lib/use-busy"

interface InstallDialogProps {
  isOpen: boolean
  onClose: () => void
}

export function InstallDialog({ isOpen, onClose }: InstallDialogProps) {
  const { install, onIPhone } = useInstall()
  const { run, isBusy, error } = useBusy()

  const handleInstall = async () => {
    if (install && (await run(install))) onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Put Bondii on your phone</DialogTitle>
          <DialogDescription>
            It gets its own icon, opens like any other app, and can tell you about new messages.
          </DialogDescription>
        </DialogHeader>
        {!install && <InstallSteps onIPhone={onIPhone} />}
        {error && <FieldError>{error}</FieldError>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {install ? "Not now" : "Close"}
          </Button>
          {install && (
            <Button type="button" disabled={isBusy} onClick={handleInstall}>Install</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
