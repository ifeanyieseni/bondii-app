import type { ReactNode } from "react"

interface StepHeadingProps {
  title: string
  description?: ReactNode
}

/** The heading at the top of every signup, login and password screen. */
export function StepHeading({ title, description }: StepHeadingProps) {
  return (
    <div className="flex flex-col gap-2 text-center text-balance">
      <h1 className="text-h2 tracking-tight">{title}</h1>
      {description && <p className="text-sm leading-relaxed text-white/60">{description}</p>}
    </div>
  )
}
