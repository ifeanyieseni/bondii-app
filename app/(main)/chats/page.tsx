import { ChatList } from "@/components/chats/ChatList"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"

export const metadata = { title: "Chats | Bondii" }

export default function ChatsPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Chats" />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <ChatList />
      </main>
    </div>
  )
}
