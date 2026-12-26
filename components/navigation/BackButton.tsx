"use client"

import { ChevronLeft } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"

/** Goes back, or to the fallback when the page was opened in a new tab. */
export function BackButton({ fallbackHref = "/" }: { fallbackHref?: string }) {
  const router = useRouter()

  const handleClick = () => {
    if (window.history.length > 1) router.back()
    else router.push(fallbackHref)
  }

  return (
    <Button type="button" variant="secondary" size="icon-lg" aria-label="Go back" onClick={handleClick}>
      <ChevronLeft className="size-6" />
    </Button>
  )
}
