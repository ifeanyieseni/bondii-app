import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { LovedScreen } from "@/components/people/LovedScreen"

export const metadata = { title: "Loved | Bondii" }

export default function LovedPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Loved" />
      <LovedScreen />
    </div>
  )
}
