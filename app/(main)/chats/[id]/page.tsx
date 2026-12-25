import { ChatRoom } from "@/components/chats/ChatRoom"

export const metadata = { title: "Chat | Bondii" }

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ChatRoom key={id} id={id} />
}
