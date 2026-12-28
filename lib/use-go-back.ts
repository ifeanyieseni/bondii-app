import { useRouter } from "next/navigation"

/** Goes back, or to the fallback when the page was opened in a new tab. */
export function useGoBack(fallbackHref: string) {
  const router = useRouter()
  return () => {
    if (window.history.length > 1) router.back()
    else router.push(fallbackHref)
  }
}
