"use client"

import { useRouter } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { CircularIconButton } from "@/components/ui/circular-icon-button"

/** Goes back, or to the fallback when the page was opened in a new tab. */
export function BackButton({ fallbackHref = "/" }: { fallbackHref?: string }) {
  const router = useRouter()

  const handleClick = () => {
    if (window.history.length > 1) router.back()
    else router.push(fallbackHref)
  }

  return (
    <CircularIconButton
      icon={ChevronLeft}
      type="button"
      aria-label="Go back"
      iconClassName="size-6"
      onClick={handleClick}
    />
  )
}
