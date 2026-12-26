import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { NotificationSettings } from "@/components/notifications/NotificationSettings"

export const metadata = { title: "Notifications | Bondii" }

export default function NotificationsPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Notifications" />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <NotificationSettings />
      </main>
    </div>
  )
}
