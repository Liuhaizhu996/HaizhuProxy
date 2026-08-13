"use client";

import * as React from "react";
import {
  Globe2,
  Filter,
  Search,
  Download,
  CheckCircle2,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CountryFlag } from "@/components/brand/country-flag";
import { StatusDot } from "@/components/brand/status-dot";
import { CopyButton } from "@/components/brand/copy-button";
import { NODES, COUNTRIES } from "@/lib/data";
import type { NodeType, NodeProtocol } from "@/lib/types";
import { cn, formatBytes, formatNumber } from "@/lib/utils";
import { toast } from "sonner";

const TYPES: { value: NodeType | "all"; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "residential", label: "Residential" },
  { value: "isp", label: "ISP" },
  { value: "datacenter", label: "Datacenter" },
  { value: "mobile", label: "Mobile" },
];

const PROTOCOLS: { value: NodeProtocol | "all"; label: string }[] = [
  { value: "all", label: "All protocols" },
  { value: "HTTP", label: "HTTP" },
  { value: "HTTPS", label: "HTTPS" },
  { value: "SOCKS5", label: "SOCKS5" },
  { value: "SOCKS4", label: "SOCKS4" },
];

export default function NodesPage() {
  const [country, setCountry] = React.useState("all");
  const [type, setType] = React.useState<NodeType | "all">("all");
  const [protocol, setProtocol] = React.useState<NodeProtocol | "all">("all");
  const [query, setQuery] = React.useState("");
  const [extracted, setExtracted] = React.useState<null | {
    host: string;
    port: number;
    user: string;
    pass: string;
  }>(null);

  const filtered = NODES.filter((n) => {
    if (country !== "all" && n.country !== country) return false;
    if (type !== "all" && n.type !== type) return false;
    if (protocol !== "all" && n.protocol !== protocol) return false;
    if (query && !`${n.countryName} ${n.city} ${n.host}`.toLowerCase().includes(query.toLowerCase()))
      return false;
    return true;
  });

  const extract = (host: string, port: number) => {
    const user = `hzp_${Math.random().toString(36).slice(2, 10)}`;
    const pass = Math.random().toString(36).slice(2, 10);
    setExtracted({ host, port, user, pass });
    toast.success("Proxy extracted");
  };

  return (
    <>
      <DashboardTopbar title="Nodes" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Country quick-pick */}
        <div className="flex gap-2 overflow-x-auto pb-1 mask-fade-edges">
          <button
            onClick={() => setCountry("all")}
            className={cn(
              "shrink-0 rounded-lg border px-3 py-1.5 text-xs transition-colors",
              country === "all"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            All regions
          </button>
          {COUNTRIES.map((c) => (
            <button
              key={c.code}
              onClick={() => setCountry(c.code)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors",
                country === c.code
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground"
              )}
            >
              <CountryFlag code={c.code} size={14} />
              {c.name}
              <span className="font-mono text-[10px] opacity-70">
                {formatNumber(c.onlineNodes)}
              </span>
            </button>
          ))}
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Country, city or host…"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as NodeType | "all")}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Protocol</Label>
              <Select value={protocol} onValueChange={(v) => setProtocol(v as NodeProtocol | "all")}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROTOCOLS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" className="gap-2">
              <Filter className="h-4 w-4" /> {filtered.length} nodes
            </Button>
          </CardContent>
        </Card>

        {/* Node grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => (
            <Card key={n.id} className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <CountryFlag code={n.country} size={28} />
                  <div>
                    <p className="text-sm font-semibold">{n.countryName}</p>
                    <p className="text-xs text-muted-foreground">{n.city}</p>
                  </div>
                </div>
                <StatusDot status={n.status} showLabel />
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                <Badge variant="muted" className="capitalize">{n.type}</Badge>
                <Badge variant="secondary">{n.protocol}</Badge>
                <Badge variant="outline" className="font-mono">:{n.port}</Badge>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md bg-secondary/40 py-2">
                  <p className="font-mono text-xs text-muted-foreground">Latency</p>
                  <p className="font-mono text-sm font-medium">{n.status === "online" ? `${n.latencyMs}ms` : "—"}</p>
                </div>
                <div className="rounded-md bg-secondary/40 py-2">
                  <p className="font-mono text-xs text-muted-foreground">Uptime</p>
                  <p className="font-mono text-sm font-medium">{n.uptime}%</p>
                </div>
                <div className="rounded-md bg-secondary/40 py-2">
                  <p className="font-mono text-xs text-muted-foreground">Load</p>
                  <p className="font-mono text-sm font-medium">{n.status === "online" ? `${n.load}%` : "—"}</p>
                </div>
              </div>

              <p className="mt-3 truncate font-mono text-xs text-muted-foreground">
                {n.host}
              </p>

              <Button
                className="mt-4 w-full"
                size="sm"
                disabled={n.status !== "online"}
                onClick={() => extract(n.host, n.port)}
              >
                <Download className="h-4 w-4" /> Extract proxy
              </Button>
            </Card>
          ))}
        </div>

        {filtered.length === 0 && (
          <Card className="p-12 text-center">
            <Globe2 className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">
              No nodes match your filters. Try widening the search.
            </p>
          </Card>
        )}
      </main>

      {/* Extraction result dialog */}
      <Dialog open={!!extracted} onOpenChange={(o) => !o && setExtracted(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-success" /> Proxy extracted
            </DialogTitle>
            <DialogDescription>
              Use these credentials to authenticate. Keep them private.
            </DialogDescription>
          </DialogHeader>
          {extracted && (
            <div className="space-y-3">
              <Field label="Endpoint" value={`${extracted.host}:${extracted.port}`} mono />
              <Field label="Username" value={extracted.user} mono />
              <Field label="Password" value={extracted.pass} mono />
              <Field
                label="Full proxy URL"
                value={`${extracted.user}:${extracted.pass}@${extracted.host}:${extracted.port}`}
                mono
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setExtracted(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card/40 px-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn("truncate text-sm", mono && "font-mono")}>{value}</p>
      </div>
      <CopyButton value={value} />
    </div>
  );
}
