import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar"
import { BackButton } from "@/components/navigation/BackButton"

interface DashboardHeaderProps {
  title: string
  /** Shown in place of the title, on pages with two views. */
  tabs?: React.ReactNode
  /** One button for the right side, such as a filter. */
  action?: React.ReactNode
  /** For pages that aren't in the bottom bar. The menu moves to the right, in place of an action. */
  hasBack?: boolean
}

export function DashboardHeader({ title, tabs, action, hasBack = false }: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between bg-black px-6 pt-safe-4 pb-4">
      {hasBack ? <BackButton fallbackHref="/dashboard" /> : <DashboardSidebar />}
      <h1 className={tabs ? "sr-only" : "rounded-full bg-brand-gradient px-6 py-2 text-xs font-bold text-white"}>
        {title}
      </h1>
      {tabs}
      {hasBack ? <DashboardSidebar /> : (action ?? <div className="size-10" />)}
    </header>
  )
}
