// Named middleware.ts, not proxy.ts, on purpose. A proxy runs on full Node, where Convex loads
// code that Netlify can't run before a page. Next.js still runs this file on the lighter runtime.
import { convexAuthNextjsProxy, nextjsProxyRedirect } from "@/lib/convexAuth"

// Signed-out visitors can open these. Everything else sends them to log in.
const PUBLIC_PAGES = [
  "/",
  "/login",
  "/signup",
  "/validate-email",
  "/forgot-password",
  "/reset-password",
  "/guidelines",
]
// There is nothing here for someone who is already signed in.
const SIGNED_OUT_PAGES = ["/", "/login", "/signup"]

export default convexAuthNextjsProxy(async (request, { isAuthenticated }) => {
  const { pathname } = request.nextUrl
  const signedIn = await isAuthenticated()
  if (!signedIn && !PUBLIC_PAGES.includes(pathname)) return nextjsProxyRedirect(request, "/login")
  if (signedIn && SIGNED_OUT_PAGES.includes(pathname)) return nextjsProxyRedirect(request, "/dashboard")
})

export const config = {
  // Skips the /auth handlers, which set their own cookies, picture files, and what a phone needs
  // to install the app.
  matcher: [
    {
      source: "/((?!auth(?:/|$)|_next/static|_next/image|manifest\\.webmanifest$|sw\\.js$|offline\\.html$|.*\\.(?:png|jpg|svg|ico|webp)$).*)",
      // Menu links load ahead of time. Several of those renewing the session at once, with one
      // slow reply, looks like a stolen session and logs the person out. Real visits renew it.
      missing: [{ type: "header", key: "next-router-prefetch" }],
    },
  ],
}
