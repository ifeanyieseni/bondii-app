import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { EditProfile } from "@/components/profile/EditProfile"

export const metadata = { title: "Edit profile | Bondii" }

export default function ProfilePage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Edit profile" hasBack />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <EditProfile />
      </main>
    </div>
  )
}
