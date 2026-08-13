"use client";

import * as React from "react";
import { Code2, KeyRound, Plus, RefreshCw, Eye, EyeOff } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { CopyButton } from "@/components/brand/copy-button";
import { maskCode } from "@/lib/utils";
import { toast } from "sonner";

interface ApiKey {
  id: string;
  name: string;
  key: string;
  created: string;
  lastUsed: string;
  active: boolean;
}

const INITIAL: ApiKey[] = [
  {
    id: "k1",
    name: "Production scraper",
    key: "hzp_live_8f3a9c2e1b7d4f60a1e9c3b5d8f2a4e6",
    created: "2026-07-12",
    lastUsed: "2m ago",
    active: true,
  },
  {
    id: "k2",
    name: "Analytics (read-only)",
    key: "hzp_live_2b4d6f8a0c1e3d5b7a9f1c3e5d7b9a1f",
    created: "2026-06-30",
    lastUsed: "1h ago",
    active: true,
  },
];

export default function CredentialsPage() {
  const [keys, setKeys] = React.useState<ApiKey[]>(INITIAL);
  const [revealed, setRevealed] = React.useState<Record<string, boolean>>({});
  const [open, setOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");

  const createKey = () => {
    const k: ApiKey = {
      id: `k${keys.length + 1}`,
      name: newName || "New key",
      key: `hzp_live_${Math.random().toString(36).slice(2, 34)}`,
      created: new Date().toISOString().slice(0, 10),
      lastUsed: "never",
      active: true,
    };
    setKeys((ks) => [k, ...ks]);
    setNewName("");
    setOpen(false);
    toast.success("API key created");
  };

  return (
    <>
      <DashboardTopbar title="API & Credentials" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Endpoint reference */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Code2 className="h-4 w-4 text-primary" /> Dynamic API endpoints
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              { m: "GET", p: "/api/v1/proxies/extract", d: "Extract a proxy by country & protocol" },
              { m: "GET", p: "/api/v1/proxies/rotate", d: "Rotate the current IP for a credential" },
              { m: "GET", p: "/api/v1/usage", d: "Query current traffic & balance usage" },
              { m: "POST", p: "/api/v1/cdk/redeem", d: "Redeem a CDK programmatically" },
            ].map((e) => (
              <div
                key={e.p}
                className="flex flex-col gap-2 rounded-lg border border-border bg-card/40 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <Badge
                    variant={e.m === "GET" ? "success" : "default"}
                    className="font-mono"
                  >
                    {e.m}
                  </Badge>
                  <code className="font-mono text-sm">{e.p}</code>
                </div>
                <span className="text-xs text-muted-foreground">{e.d}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* API keys */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">API keys</CardTitle>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" /> Create key
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create API key</DialogTitle>
                  <DialogDescription>
                    Give your key a name to identify where it&apos;s used.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-2">
                  <Label htmlFor="keyname">Key name</Label>
                  <Input
                    id="keyname"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Production scraper"
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={createKey}>Create</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent className="space-y-3">
            {keys.map((k) => (
              <div
                key={k.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-card/40 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{k.name}</span>
                    <Badge variant={k.active ? "success" : "muted"}>
                      {k.active ? "Active" : "Disabled"}
                    </Badge>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <code className="font-mono text-xs text-muted-foreground">
                      {revealed[k.id] ? k.key : maskCode(k.key, 8)}
                    </code>
                    <button
                      onClick={() =>
                        setRevealed((r) => ({ ...r, [k.id]: !r[k.id] }))
                      }
                      className="text-muted-foreground hover:text-foreground"
                      aria-label="Toggle visibility"
                    >
                      {revealed[k.id] ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <CopyButton value={k.key} />
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                    Created {k.created} · last used {k.lastUsed}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={k.active}
                      onCheckedChange={(v) =>
                        setKeys((ks) =>
                          ks.map((x) => (x.id === k.id ? { ...x, active: v } : x))
                        )
                      }
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toast.info("Key rotated")}
                    >
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Whitelist */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">IP whitelist</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input placeholder="203.0.113.42" className="font-mono" />
              <Button variant="outline">
                <Plus className="h-4 w-4" /> Add IP
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Whitelisted IPs can authenticate without a username/password.
            </p>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
