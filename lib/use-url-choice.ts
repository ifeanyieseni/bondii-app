import { usePathname, useSearchParams } from "next/navigation"

/** One choice kept in the page address, so it survives a reload or going back. The first is the default. */
export function useUrlChoice<Choice extends string>(name: string, choices: readonly Choice[]) {
  const pathname = usePathname()
  const params = useSearchParams()
  const chosen = choices.find((choice) => choice === params.get(name)) ?? choices[0]

  const choose = (choice: string) => {
    const next = new URLSearchParams(params)
    if (choice === choices[0]) next.delete(name)
    else next.set(name, choice)
    // Changes the address without asking the server for the page again.
    window.history.replaceState(null, "", next.size ? `${pathname}?${next}` : pathname)
  }

  return [chosen, choose] as const
}
