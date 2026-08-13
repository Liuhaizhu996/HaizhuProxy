"use client";

import * as React from "react";
import { Upload, Plus, Search, MoreHorizontal, Trash2, Edit } from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NODES } from "@/lib/data";
import type { NodeProtocol, NodeType } from "@/lib/types";
import { CountryFlag } from "@/components/brand/country-flag";
import { StatusDot } from "@/components/brand/status-dot";
import { useI18n } from "@/lib/i18n";
import { toast } from "sonner";

export default function AdminNodesPage() {
  const { t } = useI18n();
  const [list, setList] = React.useState(NODES);
  const [query, setQuery] = React.useState("");
  const [importOpen, setImportOpen] = React.useState(false);
  const [bulk, setBulk] = React.useState("");

  const filtered = list.filter(
    (n) =>
      n.countryName.toLowerCase().includes(query.toLowerCase()) ||
      n.city.toLowerCase().includes(query.toLowerCase()) ||
      n.host.toLowerCase().includes(query.toLowerCase())
  );

  const importNodes = () => {
    // Expected lines: country,city,type,protocol,host,port
    const lines = bulk.split("\n").filter(Boolean);
    let added = 0;
    lines.forEach((line) => {
      const [country, city, type, protocol, host, port] = line.split(",").map((s) => s.trim());
      if (!country || !host) return;
      setList((l) => [
        {
          id: `imp-${Date.now()}-${added}`,
          country: country.toUpperCase().slice(0, 2),
          countryName: country,
          city: city || "—",
          type: (type as NodeType) || "residential",
          protocol: (protocol as NodeProtocol) || "HTTP",
          host,
          port: parseInt(port) || 10000,
          status: "online",
          latencyMs: Math.floor(Math.random() * 80) + 20,
          uptime: 99.9,
          load: Math.floor(Math.random() * 50),
        },
        ...l,
      ]);
      added++;
    });
    setBulk("");
    setImportOpen(false);
    toast.success(t("nodes.imported").replace("{n}", String(added)));
  };

  return (
    <>
      <AdminTopbar title={t("nodes.title")} />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("nodes.search")}
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Dialog open={importOpen} onOpenChange={setImportOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Upload className="h-4 w-4" /> {t("nodes.bulkImport")}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t("nodes.importTitle")}</DialogTitle>
                    <DialogDescription>
                      {t("nodes.importDesc")}{" "}
                      <code className="font-mono">country,city,type,protocol,host,port</code>
                    </DialogDescription>
                  </DialogHeader>
                  <Textarea
                    rows={6}
                    value={bulk}
                    onChange={(e) => setBulk(e.target.value)}
                    placeholder={t("nodes.importPlaceholder")}
                    className="font-mono text-xs"
                  />
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setImportOpen(false)}>
                      {t("common.cancel")}
                    </Button>
                    <Button onClick={importNodes}>{t("common.import")}</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Button size="sm">
                <Plus className="h-4 w-4" /> {t("nodes.addNode")}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">{t("nodes.col.node")}</TableHead>
                  <TableHead>{t("nodes.col.type")}</TableHead>
                  <TableHead>{t("nodes.col.protocol")}</TableHead>
                  <TableHead>{t("nodes.col.endpoint")}</TableHead>
                  <TableHead>{t("nodes.col.latency")}</TableHead>
                  <TableHead>{t("nodes.col.uptime")}</TableHead>
                  <TableHead>{t("nodes.col.load")}</TableHead>
                  <TableHead>{t("nodes.col.status")}</TableHead>
                  <TableHead className="pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((n) => (
                  <TableRow key={n.id}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-3">
                        <CountryFlag code={n.country} size={20} />
                        <div>
                          <p className="text-sm font-medium">{n.countryName}</p>
                          <p className="text-xs text-muted-foreground">{n.city}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="muted" className="capitalize">{n.type}</Badge>
                    </TableCell>
                    <TableCell><Badge variant="secondary">{n.protocol}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{n.host}:{n.port}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {n.status === "online" ? `${n.latencyMs}ms` : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{n.uptime}%</TableCell>
                    <TableCell className="font-mono text-xs">{n.status === "online" ? `${n.load}%` : "—"}</TableCell>
                    <TableCell><StatusDot status={n.status} showLabel /></TableCell>
                    <TableCell className="pr-5 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem><Edit className="h-4 w-4" /> {t("common.edit")}</DropdownMenuItem>
                          <DropdownMenuItem destructive>
                            <Trash2 className="h-4 w-4" /> {t("common.delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
