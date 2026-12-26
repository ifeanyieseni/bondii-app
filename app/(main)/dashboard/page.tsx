import { CommunityList } from "@/components/communities/CommunityList"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { FinishProfileCard } from "@/components/profile/FinishProfileCard"

export const metadata = { title: "Home | Bondii" }

export default function DashboardPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Home" />
      <main className="flex flex-col gap-8 px-6 pt-4 pb-32 text-foreground">
        <FinishProfileCard />
        <CommunityList />
      </main>
    </div>
  )
}
