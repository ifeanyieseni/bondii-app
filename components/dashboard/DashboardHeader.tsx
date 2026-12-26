import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar"

interface DashboardHeaderProps {
  title: string
  /** One button for the right side, such as a filter. */
  action?: React.ReactNode
}

export function DashboardHeader({ title, action }: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between bg-black px-6 pt-safe-4 pb-4">
      <DashboardSidebar />
      <h1 className="rounded-full bg-brand-gradient px-6 py-2 text-xs font-bold text-white">{title}</h1>
      {action ?? <div className="size-10" />}
    </header>
  )
}
