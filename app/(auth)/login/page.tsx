import SignInPage from "@/components/auth/SignInPage"

interface PageProps {
  searchParams: Promise<{ convexAuthCode?: string }>
}

export default async function LoginPage({ searchParams }: PageProps) {
  // Google sends people back here with a code, which the browser then trades in.
  const { convexAuthCode } = await searchParams
  return <SignInPage isReturning={convexAuthCode !== undefined} />
}
