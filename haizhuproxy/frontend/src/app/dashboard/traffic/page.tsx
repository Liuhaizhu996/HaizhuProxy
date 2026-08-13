"use client";

import * as React from "react";
import { Activity, Download, ArrowDown, ArrowUp } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { Progress } from "@/components/ui/progress";
import { USER_CREDENTIALS, genTrafficSeries } from "@/lib/data";
import { formatBytes, formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const RANGES = ["24h", "7d", "30d"];

export default function TrafficPage() {
  const [range, setRange] = React.useState("24h");
  const series = React.useMemo(() => genTrafficSeries(range === "24h" ? 24 : range === "7d" ? 28 : 30), [range]);
  const total = series.reduce((a, d) => a + d.egress + d.ingress, 0);

  return (
    <>
      <DashboardTopbar title="Traffic" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Stat row */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Total ({range})</span>
                <Activity className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold">{formatBytes(total)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Egress ({range})</span>
                <ArrowUp className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold">
                {formatBytes(series.reduce((a, d) => a + d.egress, 0))}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Ingress ({range})</span>
                <ArrowDown className="h-4 w-4 text-traffic" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold">
                {formatBytes(series.reduce((a, d) => a + d.ingress, 0))}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Traffic monitor</CardTitle>
            <div className="flex items-center gap-2">
              <Tabs value={range} onValueChange={setRange}>
                <TabsList>
                  {RANGES.map((r) => (
                    <TabsTrigger key={r} value={r} className="text-xs">
                      {r}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <Select defaultValue="all">
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All credentials</SelectItem>
                  {USER_CREDENTIALS.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.countryCode} · {c.protocol}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={range}>
              {RANGES.map((r) => (
                <TabsContent key={r} value={r}>
                  <TrafficChart data={series} height={240} />
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        {/* Per-credential usage */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Per-credential usage</CardTitle>
            <Badge variant="muted">{USER_CREDENTIALS.length} active</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {USER_CREDENTIALS.map((c) => {
              const pct = (c.trafficUsed / c.trafficLimit) * 100;
              return (
                <div
                  key={c.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-card/40 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <CountryFlag code={c.countryCode} size={22} />
                    <div>
                      <p className="font-mono text-sm font-medium">{c.username}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.countryName} · {c.protocol} · expires {formatDateTime(c.expiresAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-48">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Usage</span>
                        <span className="font-mono">
                          {((pct)).toFixed(0)}%
                        </span>
                      </div>
                      <Progress
                        value={pct}
                        className="mt-1 h-1.5"
                        indicatorClassName={pct > 85 ? "bg-traffic" : undefined}
                      />
                      <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                        {formatBytes(c.trafficUsed)} / {formatBytes(c.trafficLimit)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="p-6">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <div className="flex items-center gap-3">
              <Download className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Export usage report</p>
                <p className="text-xs text-muted-foreground">
                  Download a CSV of your traffic logs for billing.
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={() => toastExport()}>
              Export CSV
            </Button>
          </div>
        </Card>
      </main>
    </>
  );
}

function toastExport() {
  // stage 2: GET /api/usage/export
  import("sonner").then(({ toast }) => toast.success("Report exported"));
}
