import { ChatList } from "@/components/chats/ChatList"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { NotificationPrompt } from "@/components/notifications/NotificationPrompt"

export const metadata = { title: "Chats | Bondii" }

export default function ChatsPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Chats" />
      <main className="flex flex-col gap-4 px-6 pt-4 pb-32 text-foreground">
        <NotificationPrompt />
        <ChatList />
      </main>
    </div>
  )
}
