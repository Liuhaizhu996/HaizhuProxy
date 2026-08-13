"use client";

import Link from "next/link";
import {
  Activity,
  Globe2,
  KeyRound,
  TrendingUp,
  ArrowUpRight,
  Plus,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrafficChart } from "@/components/charts/traffic-chart";
import { StatusDot } from "@/components/brand/status-dot";
import { CountryFlag } from "@/components/brand/country-flag";
import { CopyButton } from "@/components/brand/copy-button";
import { genTrafficSeries, USER_CREDENTIALS } from "@/lib/data";
import { formatBytes, formatNumber, timeAgo, cn } from "@/lib/utils";

const STATS = [
  {
    label: "Traffic balance",
    value: "32.1 GB",
    sub: "of 100 GB",
    icon: Activity,
    accent: "text-primary",
    progress: 32,
  },
  {
    label: "Active credentials",
    value: "3",
    sub: "across 3 countries",
    icon: KeyRound,
    accent: "text-traffic",
  },
  {
    label: "Data transferred (24h)",
    value: "1.84 GB",
    sub: "+12.4% vs yesterday",
    icon: TrendingUp,
    accent: "text-primary",
  },
  {
    label: "Countries available",
    value: "195+",
    sub: "6,790 nodes online",
    icon: Globe2,
    accent: "text-traffic",
  },
];

const RECENT = [
  { type: "Redeem", desc: "CDK HZP-2B9N…QR8T → +20 GB", time: "2026-08-13T07:22:00Z" },
  { type: "Extract", desc: "US · Ashburn · SOCKS5", time: "2026-08-13T06:10:00Z" },
  { type: "Traffic", desc: "JP node consumed 1.2 GB", time: "2026-08-12T22:45:00Z" },
  { type: "Invite", desc: "mira.k@indiez.dev joined", time: "2026-08-12T14:02:00Z" },
];

export default function DashboardOverview() {
  return (
    <>
      <DashboardTopbar title="Overview" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Balance banner */}
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Available traffic balance</p>
              <p className="mt-1 font-mono text-3xl font-semibold text-primary">
                32.1 GB
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Expires 2026-11-10 · Top up with a CDK
              </p>
            </div>
            <div className="flex gap-2">
              <Button asChild>
                <Link href="/dashboard/redeem">
                  <KeyRound className="h-4 w-4" /> Redeem CDK
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard/generator">
                  <Plus className="h-4 w-4" /> Extract proxy
                </Link>
              </Button>
            </div>
          </div>
        </Card>

        {/* Stat cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((s) => (
            <Card key={s.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{s.label}</span>
                  <s.icon className={cn("h-4 w-4", s.accent)} />
                </div>
                <p className="mt-3 font-mono text-2xl font-semibold">{s.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{s.sub}</p>
                {typeof s.progress === "number" && (
                  <Progress value={s.progress} className="mt-3 h-1.5" />
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {/* Traffic chart */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Traffic (last 24h)</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/dashboard/traffic">
                  Details <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              <TrafficChart data={genTrafficSeries()} />
            </CardContent>
          </Card>

          {/* Recent activity */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {RECENT.map((r, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="muted" className="text-[10px]">
                        {r.type}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {timeAgo(r.time)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm">{r.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Active credentials */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Active credentials</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/credentials">
                Manage <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {USER_CREDENTIALS.map((c) => {
              const pct = (c.trafficUsed / c.trafficLimit) * 100;
              return (
                <div
                  key={c.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-card/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <CountryFlag code={c.countryCode} size={24} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium">
                          {c.username}
                        </span>
                        <StatusDot status={c.status} showLabel />
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">
                        {c.endpoint} · {c.protocol}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-40">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Usage</span>
                        <span className="font-mono">
                          {formatBytes(c.trafficUsed)} / {formatBytes(c.trafficLimit)}
                        </span>
                      </div>
                      <Progress
                        value={pct}
                        className="mt-1 h-1.5"
                        indicatorClassName={pct > 85 ? "bg-traffic" : undefined}
                      />
                    </div>
                    <CopyButton
                      value={`${c.username}:${c.password}`}
                      label="Copy"
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <p className="text-center font-mono text-xs text-muted-foreground">
          {formatNumber(6790)} nodes online · network uptime 99.95%
        </p>
      </main>
    </>
  );
}
