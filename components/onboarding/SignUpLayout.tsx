"use client"

import React from "react"
import { ChevronLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface SignUpLayoutProps {
  children: React.ReactNode
  currentStep: number
  totalSteps: number
  onBack?: () => void
  className?: string
}

export function SignUpLayout({
  children,
  currentStep,
  totalSteps,
  onBack,
  className,
}: SignUpLayoutProps) {
  return (
    <div className={cn("flex flex-col min-h-svh bg-black text-white px-6 pt-safe-6 pb-16", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <Button
          type="button"
          variant="secondary"
          size="icon-lg"
          aria-label="Go back"
          onClick={onBack}
          disabled={!onBack}
          className="disabled:invisible"
        >
          <ChevronLeft className="size-6" />
        </Button>
        <div className="w-10 h-10 flex items-center justify-center rounded-full border border-white/20 text-xs font-medium text-white/80 tabular-nums">
          {currentStep}/{totalSteps}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col">
        {children}
      </div>
    </div>
  )
}
