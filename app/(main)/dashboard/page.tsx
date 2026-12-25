import { CommunityList } from "@/components/communities/CommunityList"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"

export const metadata = { title: "Home | Bondii" }

export default function DashboardPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Home" />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <CommunityList />
      </main>
    </div>
  )
}
