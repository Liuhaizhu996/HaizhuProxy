"use client";

import * as React from "react";
import {
  Globe2,
  KeyRound,
  RefreshCw,
  Trash2,
  Loader2,
  Eye,
  EyeOff,
  Plus,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CountryFlag } from "@/components/brand/country-flag";
import { CopyButton } from "@/components/brand/copy-button";
import { StatusDot } from "@/components/brand/status-dot";
import { USER_CREDENTIALS } from "@/lib/data";
import type { UserNodeCredential } from "@/lib/types";
import { cn, formatBytes, formatDate } from "@/lib/utils";
import { toast } from "sonner";

function genCred(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export default function MyProxiesPage() {
  const [creds, setCreds] = React.useState<UserNodeCredential[]>(USER_CREDENTIALS);
  const [revealed, setRevealed] = React.useState<Record<string, boolean>>({});
  const [regenerating, setRegenerating] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState<UserNodeCredential | null>(null);

  const regenerate = (id: string) => {
    setRegenerating(id);
    // Simulate async credential rotation (Gateway round-trip)
    setTimeout(() => {
      setCreds((cs) =>
        cs.map((c) =>
          c.id === id
            ? { ...c, username: genCred("hzp"), password: Math.random().toString(36).slice(2, 10) }
            : c
        )
      );
      setRegenerating(null);
      toast.success("Credentials regenerated — old password is now invalid");
    }, 600);
  };

  const remove = (id: string) => {
    setCreds((cs) => cs.filter((c) => c.id !== id));
    setConfirmDelete(null);
    toast.success("Proxy endpoint revoked");
  };

  return (
    <>
      <DashboardTopbar title="My Proxies" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">
                {creds.length} active endpoint{creds.length === 1 ? "" : "s"}
              </p>
              <p className="text-xs text-muted-foreground">
                Copy credentials, rotate passwords, or revoke endpoints.
              </p>
            </div>
            <Button asChild size="sm">
              <a href="/dashboard/generator">
                <Plus className="h-4 w-4" /> Generate proxy
              </a>
            </Button>
          </CardContent>
        </Card>

        {creds.length === 0 ? (
          <Card className="p-12 text-center">
            <Globe2 className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No proxies yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Generate your first endpoint to start routing traffic.
            </p>
            <Button asChild size="sm" className="mt-4">
              <a href="/dashboard/generator">Generate proxy</a>
            </Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {creds.map((c) => {
              const pct = Math.min(
                100,
                Math.round((c.trafficUsed / c.trafficLimit) * 100)
              );
              const status: "online" | "offline" | "maintenance" =
                c.status === "active" ? "online" : "offline";
              return (
                <Card key={c.id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    {/* Identity */}
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex items-center gap-3">
                        <CountryFlag code={c.countryCode} size={28} />
                        <div>
                          <p className="text-sm font-semibold">
                            {c.countryName}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {c.protocol}
                          </p>
                        </div>
                        <StatusDot status={status} showLabel />
                      </div>

                      {/* Credentials grid */}
                      <div className="grid gap-2 sm:grid-cols-2">
                        <CredField
                          label="Endpoint"
                          value={c.endpoint}
                          mono
                        />
                        <CredField
                          label="Username"
                          value={c.username}
                          mono
                        />
                        <CredField
                          label="Password"
                          value={
                            revealed[c.id]
                              ? c.password
                              : "•".repeat(c.password.length)
                          }
                          mono
                          trailing={
                            <button
                              onClick={() =>
                                setRevealed((r) => ({
                                  ...r,
                                  [c.id]: !r[c.id],
                                }))
                              }
                              className="text-muted-foreground hover:text-foreground"
                              aria-label={
                                revealed[c.id] ? "Hide password" : "Show password"
                              }
                            >
                              {revealed[c.id] ? (
                                <EyeOff className="h-3.5 w-3.5" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" />
                              )}
                            </button>
                          }
                        />
                        <CredField
                          label="Expires"
                          value={formatDate(c.expiresAt)}
                          mono
                        />
                      </div>

                      {/* Traffic */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            Traffic used
                          </span>
                          <span className="font-mono">
                            {formatBytes(c.trafficUsed)} /{" "}
                            {formatBytes(c.trafficLimit)}
                          </span>
                        </div>
                        <Progress
                          value={pct}
                          className={cn(
                            "h-1.5",
                            pct >= 90 && "[&>div]:bg-destructive",
                            pct >= 70 && pct < 90 && "[&>div]:bg-warning"
                          )}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex shrink-0 items-center gap-2 lg:flex-col lg:items-stretch">
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-2"
                        disabled={regenerating === c.id}
                        onClick={() => regenerate(c.id)}
                      >
                        {regenerating === c.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                        Regenerate
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-2 text-destructive hover:text-destructive"
                        onClick={() => setConfirmDelete(c)}
                      >
                        <Trash2 className="h-4 w-4" /> Revoke
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* Confirm revoke dialog */}
      <Dialog
        open={!!confirmDelete}
        onOpenChange={(o) => !o && setConfirmDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke this endpoint?</DialogTitle>
            <DialogDescription>
              {confirmDelete
                ? `The endpoint ${confirmDelete.endpoint} will stop working immediately. Active connections will be dropped. This cannot be undone.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmDelete && remove(confirmDelete.id)}
            >
              Revoke endpoint
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CredField({
  label,
  value,
  mono,
  trailing,
}: {
  label: string;
  value: string;
  mono?: boolean;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card/40 px-3 py-2">
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className={cn("truncate text-sm", mono && "font-mono")}>{value}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {trailing}
        <CopyButton value={value} />
      </div>
    </div>
  );
}
