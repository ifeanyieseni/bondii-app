"use client"

import { createContext, useContext, useEffect } from "react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useMediaQuery } from "@/lib/use-media-query"
import { cn } from "@/lib/utils"

// Phones, also when held sideways, where a centered dialog wouldn't fit.
const SMALL_SCREEN = "(max-width: 767px), (max-height: 500px)"

const DIALOG = {
  Root: Dialog,
  Trigger: DialogTrigger,
  Close: DialogClose,
  Header: DialogHeader,
  Title: DialogTitle,
  Description: DialogDescription,
  Footer: DialogFooter,
}
const SIDE = {
  Root: Sheet,
  Trigger: SheetTrigger,
  Close: SheetClose,
  Header: SheetHeader,
  Title: SheetTitle,
  Description: SheetDescription,
  Footer: SheetFooter,
}
const SLIDER = {
  Root: Drawer,
  Trigger: DrawerTrigger,
  Close: DrawerClose,
  Header: DrawerHeader,
  Title: DrawerTitle,
  Description: DrawerDescription,
  Footer: DrawerFooter,
}

const PartsContext = createContext<typeof DIALOG | typeof SIDE | typeof SLIDER>(DIALOG)

interface PopupProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** What it is on a wide screen. On a phone it always slides up from the bottom. */
  wide?: "dialog" | "side"
  /** Holds it in place on a phone, where a swipe closes it. Also ignore onOpenChange meanwhile. */
  isLocked?: boolean
  children: React.ReactNode
}

export function Popup({ wide = "dialog", isLocked = false, ...props }: PopupProps) {
  const isSmall = useMediaQuery(SMALL_SCREEN)
  const parts = isSmall ? SLIDER : wide === "side" ? SIDE : DIALOG
  return (
    <PartsContext value={parts}>
      {parts === SLIDER ? <Drawer dismissible={!isLocked} {...props} /> : <parts.Root {...props} />}
    </PartsContext>
  )
}

/** Highlights the pop-up itself, so a phone doesn't open its keyboard and no button looks chosen. */
const focusItself = (event: Event) => {
  event.preventDefault()
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
}

/** An opening keyboard shrinks the screen, which can hide the very box someone is typing in. */
function useKeepFocusInView(isOn: boolean) {
  useEffect(() => {
    if (!isOn) return
    const show = () => document.activeElement?.scrollIntoView({ block: "nearest" })
    window.addEventListener("resize", show)
    return () => window.removeEventListener("resize", show)
  }, [isOn])
}

export function PopupContent({ children }: { children: React.ReactNode }) {
  const parts = useContext(PartsContext)
  if (parts === SLIDER) {
    return (
      <DrawerContent
        className="mx-auto w-full max-w-md pb-safe-4 outline-none"
        onOpenAutoFocus={focusItself}
      >
        {children}
      </DrawerContent>
    )
  }
  if (parts === SIDE) {
    return (
      <SheetContent
        side="left"
        // Opens at the edge of the app's centered column (half of max-w-md), not of a wide window.
        className="outline-none data-[side=left]:left-[max(0px,calc(50%-14rem))]"
        onOpenAutoFocus={focusItself}
      >
        {children}
      </SheetContent>
    )
  }
  return <DialogContent>{children}</DialogContent>
}

/** What goes between the title and the buttons. On a phone this part scrolls when it is long. */
export function PopupBody({ children }: { children: React.ReactNode }) {
  const parts = useContext(PartsContext)
  useKeepFocusInView(parts === SLIDER)
  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        parts !== DIALOG && "min-h-0 flex-1 overflow-y-auto",
        parts === SLIDER && "p-4",
        parts === SIDE && "px-3 pb-3"
      )}
    >
      {children}
    </div>
  )
}

export function PopupTrigger({ children }: { children: React.ReactNode }) {
  const { Trigger } = useContext(PartsContext)
  return <Trigger asChild>{children}</Trigger>
}

export function PopupClose({ children }: { children: React.ReactNode }) {
  const { Close } = useContext(PartsContext)
  return <Close asChild>{children}</Close>
}

export function PopupHeader(props: React.ComponentProps<"div">) {
  const { Header } = useContext(PartsContext)
  return <Header {...props} />
}

export function PopupTitle(props: { className?: string; children: React.ReactNode }) {
  const { Title } = useContext(PartsContext)
  return <Title {...props} />
}

export function PopupDescription(props: { className?: string; children: React.ReactNode }) {
  const { Description } = useContext(PartsContext)
  return <Description {...props} />
}

/** Put the main button last. On a phone it ends up on top, within reach of a thumb. */
export function PopupFooter({ children }: { children: React.ReactNode }) {
  const parts = useContext(PartsContext)
  return (
    <parts.Footer
      className={cn(
        parts === SLIDER &&
          // Side by side when there is little height: a sideways phone, or an open keyboard.
          "flex-col-reverse [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:*:flex-1"
      )}
    >
      {children}
    </parts.Footer>
  )
}
