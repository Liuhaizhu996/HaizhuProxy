"use client";

import * as React from "react";
import { Activity, Users, Server, AlertTriangle } from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TrafficChart } from "@/components/charts/traffic-chart";
import { CountryFlag } from "@/components/brand/country-flag";
import { ADMIN_USERS, NODES, genTrafficSeries } from "@/lib/data";
import { formatBytes, cn } from "@/lib/utils";

const TOP = [
  { country: "US", name: "United States", pct: 38, traffic: 1.6 * 1024 ** 4 },
  { country: "JP", name: "Japan", pct: 18, traffic: 0.76 * 1024 ** 4 },
  { country: "DE", name: "Germany", pct: 14, traffic: 0.59 * 1024 ** 4 },
  { country: "HK", name: "Hong Kong", pct: 11, traffic: 0.46 * 1024 ** 4 },
  { country: "SG", name: "Singapore", pct: 9, traffic: 0.38 * 1024 ** 4 },
];

export default function AdminTrafficPage() {
  const [range, setRange] = React.useState("24h");
  const series = React.useMemo(
    () => genTrafficSeries(range === "24h" ? 24 : range === "7d" ? 28 : 30, 220 * 1024 ** 3),
    [range]
  );
  const total = series.reduce((a, d) => a + d.egress + d.ingress, 0);

  const heavyUsers = [...ADMIN_USERS]
    .map((u) => ({ ...u, pct: (u.trafficUsed / u.trafficLimit) * 100 }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 5);

  const alerts = NODES.filter((n) => n.status !== "online" || n.load > 55);

  return (
    <>
      <AdminTopbar title="Traffic Monitor" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            { label: "Network (24h)", value: formatBytes(total), icon: Activity, accent: "text-primary" },
            { label: "Active users", value: "1,204", icon: Users, accent: "text-traffic" },
            { label: "Nodes online", value: `${NODES.filter((n) => n.status === "online").length}/${NODES.length}`, icon: Server, accent: "text-primary" },
            { label: "Alerts", value: String(alerts.length), icon: AlertTriangle, accent: "text-traffic" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{s.label}</span>
                  <s.icon className={cn("h-4 w-4", s.accent)} />
                </div>
                <p className="mt-3 font-mono text-2xl font-semibold">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Network throughput</CardTitle>
            <div className="flex items-center gap-2">
              <Tabs value={range} onValueChange={setRange}>
                <TabsList>
                  {["24h", "7d", "30d"].map((r) => (
                    <TabsTrigger key={r} value={r} className="text-xs">{r}</TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <Select defaultValue="all">
                <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All regions</SelectItem>
                  <SelectItem value="us">United States</SelectItem>
                  <SelectItem value="jp">Japan</SelectItem>
                  <SelectItem value="de">Germany</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={range}>
              {["24h", "7d", "30d"].map((r) => (
                <TabsContent key={r} value={r}>
                  <TrafficChart data={series} height={260} />
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Top countries */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top countries by traffic</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {TOP.map((t) => (
                <div key={t.country} className="flex items-center gap-3">
                  <CountryFlag code={t.country} size={20} />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{t.name}</span>
                      <span className="font-mono text-muted-foreground">
                        {formatBytes(t.traffic)} · {t.pct}%
                      </span>
                    </div>
                    <Progress value={t.pct} className="mt-1.5 h-1.5" />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Heavy users / balance limits */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Highest usage users</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {heavyUsers.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/40 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{u.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <div className="w-32 text-right">
                    <Progress
                      value={u.pct}
                      className="h-1.5"
                      indicatorClassName={u.pct > 85 ? "bg-traffic" : undefined}
                    />
                    <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                      {u.pct.toFixed(0)}% · {formatBytes(u.trafficUsed)}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Alerts */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Node alerts</CardTitle>
            <Badge variant="warning">{alerts.length} active</Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {alerts.map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between rounded-lg border border-border bg-card/40 p-3"
              >
                <div className="flex items-center gap-3">
                  <CountryFlag code={n.country} size={20} />
                  <div>
                    <p className="text-sm font-medium">{n.countryName} · {n.city}</p>
                    <p className="font-mono text-xs text-muted-foreground">{n.host}:{n.port}</p>
                  </div>
                </div>
                <Badge variant={n.status === "online" ? "warning" : "destructive"}>
                  {n.status === "online" ? `High load ${n.load}%` : n.status}
                </Badge>
              </div>
            ))}
            {alerts.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                All nodes healthy. No alerts.
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
