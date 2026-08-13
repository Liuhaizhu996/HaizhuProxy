"use client";

import * as React from "react";
import { KeyRound, Plus, Download, Search, Sparkles } from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { CDKS } from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { CdkProduct } from "@/lib/types";
import { CopyButton } from "@/components/brand/copy-button";
import { toast } from "sonner";

const PRODUCT_LABEL: Record<CdkProduct, string> = {
  traffic: "Traffic",
  "port-days": "Port / Days",
  "isp-ip": "ISP IP",
  bandwidth: "Bandwidth",
};

export default function AdminCdkPage() {
  const [list, setList] = React.useState(CDKS);
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [open, setOpen] = React.useState(false);

  // generation form state
  const [product, setProduct] = React.useState<CdkProduct>("traffic");
  const [grantLabel, setGrantLabel] = React.useState("10 GB");
  const [count, setCount] = React.useState("10");
  const [validity, setValidity] = React.useState("90");

  const filtered = list.filter((c) => {
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    if (query && !c.code.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const generate = () => {
    const n = Math.max(1, Math.min(500, parseInt(count) || 1));
    const batch = `BATCH-${new Date().toISOString().slice(0, 10)}`;
    const created: typeof CDKS = Array.from({ length: n }).map((_, i) => {
      const seg = () => Math.random().toString(36).toUpperCase().slice(2, 6);
      const expires = new Date();
      expires.setDate(expires.getDate() + (parseInt(validity) || 90));
      return {
        id: `gen-${Date.now()}-${i}`,
        code: `HZP-${seg()}-${seg()}-${seg()}`,
        product,
        grantValue: product === "traffic" ? 10 * 1024 ** 3 : 10,
        grantLabel,
        status: "unused" as const,
        batch,
        createdAt: new Date().toISOString(),
        expiresAt: expires.toISOString(),
      };
    });
    setList((l) => [...created, ...l]);
    setOpen(false);
    toast.success(`Generated ${n} CDK${n > 1 ? "s" : ""}`);
  };

  const exportCsv = () => {
    const header = "code,product,grant,status,created,expires,usedBy\n";
    const rows = filtered
      .map((c) =>
        [c.code, c.product, c.grantLabel, c.status, c.createdAt, c.expiresAt, c.usedBy ?? ""].join(",")
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cdks-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CDK list exported");
  };

  return (
    <>
      <AdminTopbar title="CDK Management" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search CDK code…"
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["all", "unused", "used", "expired", "disabled"].map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" onClick={exportCsv}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button size="sm">
                    <Plus className="h-4 w-4" /> Generate CDK
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-primary" /> Generate CDK batch
                    </DialogTitle>
                    <DialogDescription>
                      Create redemption codes for a specific product and grant.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4">
                    <div className="space-y-2">
                      <Label>Product</Label>
                      <Select value={product} onValueChange={(v) => setProduct(v as CdkProduct)}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(PRODUCT_LABEL) as CdkProduct[]).map((p) => (
                            <SelectItem key={p} value={p}>
                              {PRODUCT_LABEL[p]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Grant label</Label>
                        <Input value={grantLabel} onChange={(e) => setGrantLabel(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label>Quantity</Label>
                        <Input
                          type="number"
                          min={1}
                          max={500}
                          value={count}
                          onChange={(e) => setCount(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Validity (days)</Label>
                      <Input
                        type="number"
                        min={1}
                        value={validity}
                        onChange={(e) => setValidity(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={generate}>
                      <KeyRound className="h-4 w-4" /> Generate
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            { label: "Total", value: list.length, v: "muted" as const },
            { label: "Unused", value: list.filter((c) => c.status === "unused").length, v: "success" as const },
            { label: "Used", value: list.filter((c) => c.status === "used").length, v: "default" as const },
            { label: "Expired / Disabled", value: list.filter((c) => c.status === "expired" || c.status === "disabled").length, v: "destructive" as const },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-5">
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="mt-2 font-mono text-2xl font-semibold">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">CDK list</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Code</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Grant</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="pr-5">Copy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.slice(0, 50).map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-5 font-mono text-xs">{c.code}</TableCell>
                    <TableCell>
                      <Badge variant="muted">{PRODUCT_LABEL[c.product]}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{c.grantLabel}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{c.batch}</TableCell>
                    <TableCell>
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
                        className="capitalize"
                      >
                        {c.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.usedAt ? formatDateTime(c.usedAt) : formatDate(c.expiresAt)}
                    </TableCell>
                    <TableCell className="pr-5">
                      <CopyButton value={c.code} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {filtered.length > 50 && (
              <p className="p-4 text-center text-xs text-muted-foreground">
                Showing 50 of {filtered.length} — export CSV for the full list.
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
