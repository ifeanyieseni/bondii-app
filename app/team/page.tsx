import { redirect } from "next/navigation"
import { TeamPage } from "@/components/team/TeamPage"
import { BackButton } from "@/components/navigation/BackButton"
import { getViewer } from "@/lib/viewer"

export const metadata = { title: "Team page | Bondii" }

/** For the Bondii team. The server functions check this again on every call. */
export default async function Page() {
  const viewer = await getViewer()
  if (viewer === null) redirect("/login")
  if (!viewer.isTeam || viewer.isClosed) redirect("/dashboard")

  return (
    <main className="min-h-svh bg-black text-foreground">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-6 pt-safe-4 pb-16">
        <header className="flex items-center gap-4">
          <BackButton fallbackHref="/dashboard" />
          <h1 className="text-lg font-semibold tracking-tight">Team page</h1>
        </header>
        <TeamPage />
      </div>
    </main>
  )
}
