import { redirect } from "next/navigation"
import { AccountClosed } from "@/components/account/AccountClosed"
import { MainShell } from "@/components/dashboard/MainShell"
import { getViewer } from "@/lib/viewer"

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer()
  if (viewer === null) redirect("/login")
  if (viewer.name === null) redirect("/welcome")
  if (viewer.isClosed) return <AccountClosed />
  return <MainShell>{children}</MainShell>
}
