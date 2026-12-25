export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-black">
      <div className="mx-auto w-full max-w-md">{children}</div>
    </div>
  )
}
