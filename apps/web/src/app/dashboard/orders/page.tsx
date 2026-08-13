"use client";

import * as React from "react";
import {
  Receipt,
  Download,
  KeyRound,
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
} from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CopyButton } from "@/components/brand/copy-button";
import { CDKS } from "@/lib/data";
import type { CdkStatus } from "@/lib/types";
import { formatBytes, formatDateTime, maskCode } from "@/lib/utils";

const STATUS_META: Record<
  CdkStatus,
  {
    label: string;
    variant: "success" | "muted" | "warning" | "destructive";
    icon: typeof CheckCircle2;
  }
> = {
  unused: { label: "Unused", variant: "muted", icon: Clock },
  used: { label: "Redeemed", variant: "success", icon: CheckCircle2 },
  expired: { label: "Expired", variant: "warning", icon: XCircle },
  disabled: { label: "Disabled", variant: "destructive", icon: Ban },
};

export default function OrdersPage() {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<CdkStatus | "all">("all");

  // Mock: show CDKs the current user has interacted with (used) plus all
  // for demonstration of the history view.
  const filtered = CDKS.filter((c) => {
    if (status !== "all" && c.status !== status) return false;
    if (
      query &&
      !`${c.code} ${c.batch} ${c.product}`.toLowerCase().includes(query.toLowerCase().trim())
    )
      return false;
    return true;
  }).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const redeemedCount = CDKS.filter((c) => c.status === "used").length;
  const totalBytes = CDKS.filter((c) => c.status === "used" && c.product === "traffic").reduce(
    (s, c) => s + c.grantValue,
    0
  );

  return (
    <>
      <DashboardTopbar title="CDK History" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Redeemed CDKs</p>
              <KeyRound className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold">{redeemedCount}</p>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Traffic granted</p>
              <Receipt className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold">
              {formatBytes(totalBytes)}
            </p>
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Total records</p>
              <Receipt className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold">{CDKS.length}</p>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by code, batch or product…"
                className="font-mono"
              />
            </div>
            <div className="w-full sm:w-44">
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as CdkStatus | "all")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="used">Redeemed</SelectItem>
                  <SelectItem value="unused">Unused</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                  <SelectItem value="disabled">Disabled</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" className="gap-2">
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </CardContent>
        </Card>

        {/* Table */}
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-12 text-center">
              <Receipt className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                No CDK records match your filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>CDK Code</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Granted</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Redeemed</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => {
                    const meta = STATUS_META[c.status];
                    const Icon = meta.icon;
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-xs">
                              {maskCode(c.code)}
                            </code>
                            <CopyButton value={c.code} />
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="muted" className="capitalize">
                            {c.product}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {c.product === "traffic"
                            ? formatBytes(c.grantValue)
                            : c.grantLabel}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {c.batch}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {c.usedAt ? formatDateTime(c.usedAt) : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={meta.variant} className="gap-1">
                            <Icon className="h-3 w-3" />
                            {meta.label}
                          </Badge>
                        </TableCell>
                        <TableCell />
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </main>
    </>
  );
}
