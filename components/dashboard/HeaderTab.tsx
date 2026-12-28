import { TabsTrigger } from "@/components/ui/tabs"

/** A tab in the page header, in the brand color when it is chosen. */
export function HeaderTab(props: React.ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      {...props}
      className="data-active:bg-brand-gradient data-active:text-black dark:data-active:text-black dark:data-active:hover:text-black"
    />
  )
}
