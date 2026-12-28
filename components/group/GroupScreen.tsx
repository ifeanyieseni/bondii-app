"use client"

import { CommunityList } from "@/components/communities/CommunityList"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { HeaderTab } from "@/components/dashboard/HeaderTab"
import { OutingList } from "@/components/outings/OutingList"
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs"
import { useUrlChoice } from "@/lib/use-url-choice"

const TABS = ["communities", "outings"] as const

/** Everywhere people meet as a group: the chats they join, and the hangouts. */
export function GroupScreen() {
  const [tab, setTab] = useUrlChoice("show", TABS)
  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-0">
      <DashboardHeader
        title="Group"
        tabs={
          <TabsList>
            <HeaderTab value="communities">Communities</HeaderTab>
            <HeaderTab value="outings">Hangouts</HeaderTab>
          </TabsList>
        }
      />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <TabsContent value="communities"><CommunityList /></TabsContent>
        <TabsContent value="outings"><OutingList /></TabsContent>
      </main>
    </Tabs>
  )
}
