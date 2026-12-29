"use client"

import { Bell, Settings } from "lucide-react"
import { DashboardHeader } from "@/components/dashboard/DashboardHeader"
import { HeaderTab } from "@/components/dashboard/HeaderTab"
import { NewsList } from "@/components/notifications/NewsList"
import { NotificationSettings } from "@/components/notifications/NotificationSettings"
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs"
import { useUrlChoice } from "@/lib/use-url-choice"

const TABS = ["news", "settings"] as const

export function NotificationsScreen() {
  const [tab, setTab] = useUrlChoice("tab", TABS)
  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-0">
      <DashboardHeader
        title="Notifications"
        hasBack
        tabs={
          <TabsList>
            <HeaderTab value="news"><Bell aria-hidden />News</HeaderTab>
            <HeaderTab value="settings"><Settings aria-hidden />Settings</HeaderTab>
          </TabsList>
        }
      />
      <main className="px-6 pt-4 pb-32 text-foreground">
        <TabsContent value="news"><NewsList /></TabsContent>
        <TabsContent value="settings"><NotificationSettings /></TabsContent>
      </main>
    </Tabs>
  )
}
