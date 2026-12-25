import { fetchQuery } from "convex/nextjs"
import { api } from "@/convex/_generated/api"
import { convexAuthNextjsAccessToken } from "@/lib/convexAuth"

/** The person making this request, read on the server. Null when signed out. */
export async function getViewer() {
  const token = await convexAuthNextjsAccessToken()
  if (!token) return null
  return await fetchQuery(api.users.me, {}, { token })
}
