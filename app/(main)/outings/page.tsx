import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { OutingList } from "@/components/outings/OutingList"

export const metadata = { title: "Outings | Bondii" }

export default function OutingsPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Outings" />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <OutingList />
      </main>
    </div>
  )
}
