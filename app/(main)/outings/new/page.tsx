import { BackButton } from "@/components/navigation/BackButton"
import { OutingForm } from "@/components/outings/OutingForm"

export const metadata = { title: "Create a hangout | Bondii" }

interface NewOutingPageProps {
  searchParams: Promise<{ change?: string | string[] }>
}

export default async function NewOutingPage({ searchParams }: NewOutingPageProps) {
  const { change } = await searchParams
  const changeId = typeof change === "string" ? change : undefined
  return (
    <main className="flex flex-col gap-6 px-6 pt-safe-4 pb-32 text-foreground">
      <BackButton fallbackHref="/group?show=outings" />
      <h1 className="text-h2">{changeId ? "Change your hangout" : "Create a hangout"}</h1>
      <OutingForm changeId={changeId} />
    </main>
  )
}
