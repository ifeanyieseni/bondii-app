import { useAuthToken } from "@convex-dev/auth/react"
import { ConvexHttpClient } from "convex/browser"
import { useConvex } from "convex/react"
import { useEffect } from "react"
import { api } from "@/convex/_generated/api"
import { ONLINE_EVERY } from "@/lib/online-rules"

/** Finishes even when the page has already closed. */
const fetchToTheEnd: typeof fetch = (input, init) => fetch(input, { ...init, keepalive: true })

/**
 * Says you're here while Bondii is on screen, and that you left as soon as it isn't.
 *
 * These don't go through the live connection. It asks people whether they really want
 * to leave the page while anything is still being sent, and this isn't worth asking for.
 */
export function useOnline() {
  const token = useAuthToken()
  const { url } = useConvex()

  useEffect(() => {
    if (token === null) return
    const server = new ConvexHttpClient(url, { auth: token, fetch: fetchToTheEnd, logger: false })
    // Nothing to tell the person if one of these fails. The next one puts it right.
    const ignore = () => {}
    const sayHere = () => server.mutation(api.online.beat, {}).catch(ignore)
    let timer: ReturnType<typeof setInterval> | undefined
    const update = () => {
      clearInterval(timer)
      if (document.visibilityState === "visible") {
        sayHere()
        timer = setInterval(sayHere, ONLINE_EVERY)
      } else {
        server.mutation(api.online.leave, {}).catch(ignore)
      }
    }
    update()
    document.addEventListener("visibilitychange", update)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", update)
    }
  }, [token, url])
}
