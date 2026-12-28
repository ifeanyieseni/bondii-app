import { redirect } from "next/navigation"
import { BackButton } from "@/components/navigation/BackButton"
import { OutingForm } from "@/components/outings/OutingForm"
import { getViewer } from "@/lib/viewer"

export const metadata = { title: "Add a paid hangout | Bondii" }

/** For the Bondii team. The server checks this again when it is sent. */
export default async function Page() {
  const viewer = await getViewer()
  if (viewer === null) redirect("/login")
  if (!viewer.isTeam || viewer.isClosed) redirect("/dashboard")

  return (
    <main className="min-h-svh bg-black text-foreground">
      <div className="mx-auto flex max-w-md flex-col gap-6 px-6 pt-safe-4 pb-16">
        <BackButton fallbackHref="/team?tab=hangouts" />
        <h1 className="text-h2">Add a paid hangout</h1>
        <OutingForm isPaid />
      </div>
    </main>
  )
}
