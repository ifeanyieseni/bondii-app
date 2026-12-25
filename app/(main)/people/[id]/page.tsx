import { PersonDetails } from "@/components/people/PersonDetails"

export const metadata = { title: "Profile | Bondii" }

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <PersonDetails key={id} id={id} />
}
