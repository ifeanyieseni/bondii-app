import { OutingDetails } from "@/components/outings/OutingDetails"
import { BackButton } from "@/components/navigation/BackButton"

export const metadata = { title: "Hangout | Bondii" }

export default async function OutingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <main className="flex flex-col gap-4 px-6 pt-safe-4 pb-32 text-foreground">
      <BackButton fallbackHref="/group?show=outings" />
      <OutingDetails id={id} />
    </main>
  )
}
