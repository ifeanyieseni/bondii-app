import { CommunityDetails } from "@/components/communities/CommunityDetails"
import { BackButton } from "@/components/navigation/BackButton"

export const metadata = { title: "Community | Bondii" }

export default async function CommunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <main className="flex flex-col gap-4 px-6 pt-safe-4 pb-32 text-foreground">
      <BackButton fallbackHref="/dashboard" />
      <CommunityDetails id={id} />
    </main>
  )
}
