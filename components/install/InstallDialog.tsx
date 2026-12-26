"use client"

import { InstallSteps } from "@/components/install/InstallSteps"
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
    <Popup open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <PopupContent>
        <PopupHeader>
          <PopupTitle>Put Bondii on your phone</PopupTitle>
          <PopupDescription>
            It gets its own icon, opens like any other app, and can tell you about new messages.
          </PopupDescription>
        </PopupHeader>
        {(!install || error) && (
          <PopupBody>
            {!install && <InstallSteps onIPhone={onIPhone} />}
            {error && <FieldError>{error}</FieldError>}
          </PopupBody>
        )}
        <PopupFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {install ? "Not now" : "Close"}
          </Button>
          {install && (
            <Button type="button" disabled={isBusy} onClick={handleInstall}>Install</Button>
          )}
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
