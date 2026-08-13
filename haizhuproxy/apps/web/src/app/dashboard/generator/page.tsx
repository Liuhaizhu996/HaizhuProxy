"use client";

import * as React from "react";
import {
  Wand2,
  Loader2,
  CheckCircle2,
  Globe2,
  Layers,
  Shuffle,
  Hash,
  Database,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CountryFlag } from "@/components/brand/country-flag";
import { CopyButton } from "@/components/brand/copy-button";
import { COUNTRIES } from "@/lib/data";
import type { NodeProtocol } from "@/lib/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type ProxyType = "residential" | "static-isp" | "datacenter" | "rotating" | "dedicated";
type SessionType = "rotating" | "sticky" | "static";

const PROXY_TYPES: { value: ProxyType; label: string; desc: string }[] = [
  { value: "residential", label: "Residential", desc: "Real ISP residential IPs" },
  { value: "static-isp", label: "Static ISP", desc: "Dedicated ISP, unlimited traffic" },
  { value: "datacenter", label: "Datacenter", desc: "Fast datacenter IPs" },
  { value: "rotating", label: "Rotating", desc: "Auto-rotate on each request" },
  { value: "dedicated", label: "Dedicated", desc: "Private, no shared bandwidth" },
];

const PROTOCOLS: { value: NodeProtocol; label: string }[] = [
  { value: "HTTP", label: "HTTP" },
  { value: "HTTPS", label: "HTTPS" },
  { value: "SOCKS5", label: "SOCKS5" },
];

const SESSIONS: { value: SessionType; label: string; desc: string }[] = [
  { value: "rotating", label: "Rotating", desc: "New IP per request" },
  { value: "sticky", label: "Sticky", desc: "Same IP for a session window" },
  { value: "static", label: "Static", desc: "Fixed IP (ISP/Dedicated)" },
];

const TRAFFIC_OPTIONS = [
  { value: 1073741824, label: "1 GB" },
  { value: 5368709120, label: "5 GB" },
  { value: 10737418240, label: "10 GB" },
  { value: 53687091200, label: "50 GB" },
  { value: 107374182400, label: "100 GB" },
];

interface GeneratedEndpoint {
  id: string;
  protocol: NodeProtocol;
  host: string;
  port: number;
  username: string;
  password: string;
  country: string;
}

function genStr(len: number) {
  return Math.random()
    .toString(36)
    .slice(2, 2 + len);
}

export default function GeneratorPage() {
  const [country, setCountry] = React.useState("US");
  const [region, setRegion] = React.useState("auto");
  const [proxyType, setProxyType] = React.useState<ProxyType>("residential");
  const [protocol, setProtocol] = React.useState<NodeProtocol>("SOCKS5");
  const [sessionType, setSessionType] = React.useState<SessionType>("sticky");
  const [quantity, setQuantity] = React.useState(3);
  const [traffic, setTraffic] = React.useState(5368709120);
  const [generating, setGenerating] = React.useState(false);
  const [result, setResult] = React.useState<GeneratedEndpoint[] | null>(null);

  const countryObj = COUNTRIES.find((c) => c.code === country);

  const generate = () => {
    setGenerating(true);
    setResult(null);
    // Simulate Gateway allocation round-trip
    setTimeout(() => {
      const hostBase = countryObj
        ? `${country.toLowerCase()}-${proxyType.split("-")[0]}.${countryObj.code.toLowerCase()}01.haizhu.net`
        : "gw.haizhu.net";
      const endpoints: GeneratedEndpoint[] = Array.from({ length: quantity }).map(
        (_, i) => ({
          id: `ep_${genStr(8)}`,
          protocol,
          host: hostBase,
          port: 8000 + i,
          username: `hzp_${genStr(8)}`,
          password: genStr(10),
          country,
        })
      );
      setResult(endpoints);
      setGenerating(false);
      toast.success(`Generated ${quantity} ${protocol} endpoint${quantity > 1 ? "s" : ""}`);
    }, 700);
  };

  return (
    <>
      <DashboardTopbar title="Proxy Generator" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,420px)]">
          {/* Config form */}
          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">Configuration</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Country */}
              <div className="space-y-1.5">
                <Label className="text-xs">Country</Label>
                <Select value={country} onValueChange={setCountry}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COUNTRIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        <span className="flex items-center gap-2">
                          <CountryFlag code={c.code} size={16} />
                          {c.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Region */}
              <div className="space-y-1.5">
                <Label className="text-xs">Region</Label>
                <Select value={region} onValueChange={setRegion}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Auto (best latency)</SelectItem>
                    <SelectItem value="east">East</SelectItem>
                    <SelectItem value="west">West</SelectItem>
                    <SelectItem value="central">Central</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Proxy type */}
            <div className="mt-4 space-y-1.5">
              <Label className="text-xs">Proxy type</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PROXY_TYPES.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => setProxyType(t.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2.5 text-left transition-colors",
                      proxyType === t.value
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    <p className="text-xs font-semibold">{t.label}</p>
                    <p className="text-[10px] text-muted-foreground">{t.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Protocol */}
            <div className="mt-4 space-y-1.5">
              <Label className="text-xs flex items-center gap-1.5">
                <Layers className="h-3 w-3" /> Protocol
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {PROTOCOLS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => setProtocol(p.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-center font-mono text-xs transition-colors",
                      protocol === p.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-muted-foreground">
                Protocol Adapter supports HTTP/HTTPS/SOCKS5; additional protocols
                can be added without UI changes.
              </p>
            </div>

            {/* Session type */}
            <div className="mt-4 space-y-1.5">
              <Label className="text-xs flex items-center gap-1.5">
                <Shuffle className="h-3 w-3" /> Session type
              </Label>
              <div className="grid grid-cols-3 gap-2">
                {SESSIONS.map((s) => (
                  <button
                    key={s.value}
                    onClick={() => setSessionType(s.value)}
                    disabled={proxyType === "static-isp" && s.value === "rotating"}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                      sessionType === s.value
                        ? "border-primary bg-primary/10"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    <p className="text-xs font-semibold">{s.label}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {/* Quantity */}
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1.5">
                  <Hash className="h-3 w-3" /> Quantity
                </Label>
                <Select
                  value={String(quantity)}
                  onValueChange={(v) => setQuantity(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 3, 5, 10, 20].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n} endpoint{n > 1 ? "s" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Traffic */}
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1.5">
                  <Database className="h-3 w-3" /> Traffic per endpoint
                </Label>
                <Select
                  value={String(traffic)}
                  onValueChange={(v) => setTraffic(Number(v))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TRAFFIC_OPTIONS.map((t) => (
                      <SelectItem key={t.value} value={String(t.value)}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              className="mt-6 w-full"
              size="lg"
              disabled={generating}
              onClick={generate}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating…
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" /> Generate {quantity}{" "}
                  {protocol} endpoint{quantity > 1 ? "s" : ""}
                </>
              )}
            </Button>
          </Card>

          {/* Result panel */}
          <Card className="p-5 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Generated endpoints</h2>
              {result && (
                <Badge variant="success">{result.length} ready</Badge>
              )}
            </div>

            {generating ? (
              <div className="space-y-3">
                {Array.from({ length: quantity }).map((_, i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-lg bg-muted/40"
                  />
                ))}
              </div>
            ) : result ? (
              <div className="space-y-3">
                {result.map((ep) => (
                  <div
                    key={ep.id}
                    className="rounded-lg border border-border bg-card/40 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="font-mono">
                        {ep.protocol}
                      </Badge>
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    </div>
                    <div className="mt-2 space-y-1">
                      <Row label="Endpoint" value={`${ep.host}:${ep.port}`} />
                      <Row label="Username" value={ep.username} />
                      <Row label="Password" value={ep.password} />
                    </div>
                    <div className="mt-2 flex gap-2">
                      <CopyButton
                        value={`${ep.username}:${ep.password}@${ep.host}:${ep.port}`}
                        label="Copy proxy URL"
                        className="flex-1 justify-center"
                      />
                    </div>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={generate}
                >
                  <Wand2 className="h-4 w-4" /> Regenerate
                </Button>
              </div>
            ) : (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
                <Globe2 className="h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">No endpoints yet</p>
                <p className="mt-1 max-w-[240px] text-xs text-muted-foreground">
                  Configure your options on the left and generate{" "}
                  {protocol} endpoints for {countryObj?.name}.
                </p>
              </div>
            )}
          </Card>
        </div>
      </main>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <span className="truncate font-mono text-xs">{value}</span>
    </div>
  );
}
