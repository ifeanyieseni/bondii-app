import { BlockedList } from "@/components/people/BlockedList"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"

export const metadata = { title: "Blocked people | Bondii" }

export default function BlockedPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Blocked people" hasBack />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <BlockedList />
      </main>
    </div>
  )
}
