import { SignUpContainer } from "@/components/onboarding/SignUpContainer"

interface PageProps {
  searchParams: Promise<{ convexAuthCode?: string }>
}

export default async function SignUpPage({ searchParams }: PageProps) {
  // Google sends people back here with a code, which the browser then trades in.
  const { convexAuthCode } = await searchParams
  return <SignUpContainer isReturning={convexAuthCode !== undefined} />
}
