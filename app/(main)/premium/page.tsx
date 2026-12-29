import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { PremiumScreen } from "@/components/premium/PremiumScreen"

export const metadata = { title: "Premium | Bondii" }

export default function PremiumPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Premium" hasBack />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <PremiumScreen />
      </main>
    </div>
  )
}
