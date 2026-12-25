import { AuthMessage } from "@/components/auth/AuthMessage"
import { ValidateEmail } from "@/components/auth/ValidateEmail"

export const metadata = { title: "Confirm your email | Bondii" }

export default async function ValidateEmailPage({ searchParams }: PageProps<"/validate-email">) {
  const { code } = await searchParams
  if (typeof code !== "string") {
    return (
      <AuthMessage title="This link is incomplete" action={{ label: "Sign up", href: "/signup" }}>
        Use the whole link from your email.
      </AuthMessage>
    )
  }
  return <ValidateEmail emailCode={code} />
}
