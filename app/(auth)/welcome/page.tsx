import { redirect } from "next/navigation"
import { ProfileContainer } from "@/components/onboarding/ProfileContainer"
import { getViewer } from "@/lib/viewer"

export const metadata = { title: "Set up your profile | Bondii" }

export default async function WelcomePage() {
  const viewer = await getViewer()
  if (viewer === null) redirect("/login")
  if (viewer.name !== null) redirect("/dashboard")
  return <ProfileContainer userId={viewer.userId} />
}
