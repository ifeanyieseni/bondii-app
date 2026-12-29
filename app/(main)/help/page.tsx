import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { HelpQuestions } from "@/components/help/HelpQuestions"
import { MessageUs } from "@/components/help/MessageUs"

export const metadata = { title: "Get help | Bondii" }

export default function HelpPage() {
  return (
    <div className="flex flex-col">
      <DashboardHeader title="Get help" hasBack />
      <main className="flex flex-col gap-8 px-6 pt-4 pb-32 text-foreground">
        <HelpQuestions />
        <MessageUs />
      </main>
    </div>
  )
}
