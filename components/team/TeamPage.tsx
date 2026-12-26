"use client"

import { api } from "@/convex/_generated/api"
import { ClosedAccounts } from "@/components/team/ClosedAccounts"
import { TeamPhotos } from "@/components/team/TeamPhotos"
import { TeamReports } from "@/components/team/TeamReports"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useMemberQuery } from "@/lib/use-member-query"
import { useUrlChoice } from "@/lib/use-url-choice"

export function TeamPage() {
  const waiting = useMemberQuery(api.team.waiting, {})
  const [tab, setTab] = useUrlChoice("tab", ["photos", "reports", "closed"])
  const tabs = [
    { id: "photos", label: "Photos", count: waiting?.photos, content: <TeamPhotos /> },
    { id: "reports", label: "Reports", count: waiting?.reports, content: <TeamReports /> },
    { id: "closed", label: "Closed", count: 0, content: <ClosedAccounts /> },
  ]

  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-6">
      <TabsList className="w-full">
        {tabs.map(({ id, label, count }) => (
          <TabsTrigger key={id} value={id}>
            {label}
            {!!count && <Badge className="tabular-nums">{count}</Badge>}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(({ id, content }) => (
        <TabsContent key={id} value={id}>{content}</TabsContent>
      ))}
    </Tabs>
  )
}
