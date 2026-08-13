"use client";

import Link from "next/link";
import {
  Users,
  KeyRound,
  Activity,
  TrendingUp,
  ArrowUpRight,
  DollarSign,
  Globe2,
  Server,
} from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TrafficChart } from "@/components/charts/traffic-chart";
import { CountryFlag } from "@/components/brand/country-flag";
import { StatusDot } from "@/components/brand/status-dot";
import { ADMIN_USERS, CDKS, NODES, genTrafficSeries } from "@/lib/data";
import { formatBytes, formatNumber, formatDate, timeAgo } from "@/lib/utils";

const KPI = [
  { label: "Total users", value: "2,847", delta: "+128", icon: Users, accent: "text-primary" },
  { label: "Active CDKs", value: formatNumber(CDKS.filter((c) => c.status === "unused").length), delta: "+34", icon: KeyRound, accent: "text-traffic" },
  { label: "Network traffic (24h)", value: "4.2 TB", delta: "+8.1%", icon: Activity, accent: "text-primary" },
  { label: "Revenue (MTD)", value: "$48,210", delta: "+12.4%", icon: DollarSign, accent: "text-traffic" },
];

export default function AdminDashboard() {
  const onlineNodes = NODES.filter((n) => n.status === "online").length;

  return (
    <>
      <AdminTopbar title="Dashboard" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* KPI cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {KPI.map((k) => (
            <Card key={k.label}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{k.label}</span>
                  <k.icon className={`h-4 w-4 ${k.accent}`} />
                </div>
                <p className="mt-3 font-mono text-2xl font-semibold">{k.value}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-success">
                  <TrendingUp className="h-3 w-3" /> {k.delta} this week
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {/* Network traffic chart */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Network traffic</CardTitle>
              <Badge variant="success">live</Badge>
            </CardHeader>
            <CardContent>
              <TrafficChart data={genTrafficSeries(24, 180 * 1024 ** 3)} height={240} />
            </CardContent>
          </Card>

          {/* Network health */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Network health</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border bg-card/40 p-3">
                <div className="flex items-center gap-3">
                  <Server className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">Nodes online</p>
                    <p className="text-xs text-muted-foreground">of {NODES.length} tracked</p>
                  </div>
                </div>
                <p className="font-mono text-lg font-semibold text-primary">
                  {onlineNodes}/{NODES.length}
                </p>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-card/40 p-3">
                <div className="flex items-center gap-3">
                  <Globe2 className="h-5 w-5 text-traffic" />
                  <div>
                    <p className="text-sm font-medium">Countries</p>
                    <p className="text-xs text-muted-foreground">active pools</p>
                  </div>
                </div>
                <p className="font-mono text-lg font-semibold">13</p>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border bg-card/40 p-3">
                <div className="flex items-center gap-3">
                  <Activity className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">Avg uptime</p>
                    <p className="text-xs text-muted-foreground">rolling 30d</p>
                  </div>
                </div>
                <p className="font-mono text-lg font-semibold text-success">99.95%</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Recent users */}
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Recent users</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/users">
                  All <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {ADMIN_USERS.slice(0, 5).map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-card/40 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{u.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="muted" className="capitalize">{u.plan}</Badge>
                    <StatusDot status={u.status === "banned" ? "suspended" : u.status === "active" ? "active" : "suspended"} showLabel />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Recent CDKs */}
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Latest CDKs</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/admin/cdk">
                  All <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              {CDKS.slice(0, 5).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-card/40 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs">{c.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.grantLabel} · {formatDate(c.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      c.status === "unused"
                        ? "success"
                        : c.status === "used"
                          ? "default"
                          : c.status === "expired"
                            ? "muted"
                            : "destructive"
                    }
                  >
                    {c.status}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Node status table */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Node status</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/nodes">
                Manage <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {NODES.slice(0, 6).map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between rounded-lg border border-border bg-card/40 p-3"
              >
                <div className="flex items-center gap-3">
                  <CountryFlag code={n.country} size={20} />
                  <div>
                    <p className="text-sm font-medium">
                      {n.countryName} · {n.city}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{n.host}:{n.port}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-xs text-muted-foreground">
                    {n.status === "online" ? `${n.latencyMs}ms` : "—"}
                  </span>
                  <StatusDot status={n.status} showLabel />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <p className="text-center font-mono text-xs text-muted-foreground">
          Last sync {timeAgo(new Date().toISOString())} · {formatBytes(4.2 * 1024 ** 4)} routed today
        </p>
      </main>
    </>
  );
}
