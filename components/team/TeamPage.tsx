"use client"

import { api } from "@/convex/_generated/api"
import { ClosedAccounts } from "@/components/team/ClosedAccounts"
import { TeamHelp } from "@/components/team/TeamHelp"
import { TeamHangouts } from "@/components/team/TeamHangouts"
import { TeamPhotos } from "@/components/team/TeamPhotos"
import { TeamReports } from "@/components/team/TeamReports"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useMemberQuery } from "@/lib/use-member-query"
import { useUrlChoice } from "@/lib/use-url-choice"

export function TeamPage() {
  const waiting = useMemberQuery(api.team.waiting, {})
  const [tab, setTab] = useUrlChoice("tab", ["photos", "hangouts", "reports", "help", "closed"])
  const tabs = [
    { id: "photos", label: "Photos", count: waiting?.photos, content: <TeamPhotos /> },
    { id: "hangouts", label: "Hangouts", count: waiting?.hangouts, content: <TeamHangouts /> },
    { id: "reports", label: "Reports", count: waiting?.reports, content: <TeamReports /> },
    { id: "help", label: "Help", count: waiting?.help, content: <TeamHelp /> },
    { id: "closed", label: "Closed", count: 0, content: <ClosedAccounts /> },
  ]

  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-6">
      {/* Scrolls sideways when a narrow phone can't fit every count. */}
      <div className="overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
        <TabsList className="w-full min-w-max">
          {tabs.map(({ id, label, count }) => (
            <TabsTrigger key={id} value={id}>
              {label}
              {!!count && <Badge className="tabular-nums">{count}</Badge>}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map(({ id, content }) => (
        <TabsContent key={id} value={id}>{content}</TabsContent>
      ))}
    </Tabs>
  )
}
