"use client"

import { ChevronLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useGoBack } from "@/lib/use-go-back"

export function BackButton({ fallbackHref = "/" }: { fallbackHref?: string }) {
  const goBack = useGoBack(fallbackHref)

  return (
    <Button type="button" variant="secondary" size="icon-lg" aria-label="Go back" onClick={goBack}>
      <ChevronLeft className="size-6" />
    </Button>
  )
}
