import Link from "next/link"
import { inlineLinkClassName } from "@/lib/form-styles"
import { cn } from "@/lib/utils"

/** Goes next to every way of making an account. */
export function GuidelinesNotice() {
  return (
    <p className="text-center text-xs text-balance text-white/60">
      By creating an account, you agree to follow our{" "}
      {/* A new tab, because leaving would lose what has been typed. */}
      <Link href="/guidelines" target="_blank" className={cn(inlineLinkClassName, "underline")}>
        community guidelines
        <span className="sr-only"> (opens in a new tab)</span>
      </Link>
      .
    </p>
  )
}
