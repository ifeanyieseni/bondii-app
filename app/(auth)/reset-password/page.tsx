import { AuthMessage } from "@/components/auth/AuthMessage"
import { ResetPassword } from "@/components/auth/ResetPassword"

export const metadata = { title: "Choose a new password | Bondii" }

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { code } = await searchParams
  if (typeof code !== "string") {
    return (
      <AuthMessage
        title="This link is incomplete"
        action={{ label: "Get a new link", href: "/forgot-password" }}
      >
        Use the whole link from your email.
      </AuthMessage>
    )
  }
  return <ResetPassword emailCode={code} />
}
