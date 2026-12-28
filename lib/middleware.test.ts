import { unstable_doesMiddlewareMatch as runsOn } from "next/experimental/testing/server"
import { expect, test, vi } from "vitest"

// Only the list of addresses is tested here, so the sign-in library can stay out of it.
vi.mock("@/lib/convexAuth", () => ({ convexAuthNextjsProxy: vi.fn(), nextjsProxyRedirect: vi.fn() }))
const { config } = await import("../middleware")
const visit = (url: string, headers = {}) => runsOn({ config, nextConfig: {}, url, headers })

test("real visits go through the sign-in guard", () => {
  for (const page of ["/dashboard", "/chats/abc", "/team", "/login", "/help"]) expect(visit(page)).toBe(true)
})

test("a link loading ahead of time never renews the session", () => {
  expect(visit("/chats", { "next-router-prefetch": "1", rsc: "1" })).toBe(false)
  expect(visit("/chats", { rsc: "1" })).toBe(true)
})

test("the session's own addresses and picture files are left alone", () => {
  for (const path of ["/auth/refresh", "/sw.js", "/icons/icon.png"]) expect(visit(path)).toBe(false)
})
