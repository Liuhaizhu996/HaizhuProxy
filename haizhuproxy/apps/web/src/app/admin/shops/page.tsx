"use client";

import * as React from "react";
import { Plus, ExternalLink, Edit, Trash2, ShoppingBag, Globe2 } from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SHOPS } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { toast } from "sonner";

interface ShopLink {
  id: string;
  name: string;
  url: string;
  region: string;
  active: boolean;
  orders: number;
}

export default function AdminShopsPage() {
  const [shops, setShops] = React.useState<ShopLink[]>(SHOPS);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", url: "", region: "Global" });

  const addShop = () => {
    if (!form.name || !form.url) return;
    setShops((s) => [
      { id: `s${Date.now()}`, name: form.name, url: form.url, region: form.region, active: true, orders: 0 },
      ...s,
    ]);
    setForm({ name: "", url: "", region: "Global" });
    setOpen(false);
    toast.success("Shop added");
  };

  return (
    <>
      <AdminTopbar title="Shop Links" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Authorized CDK shops</CardTitle>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4" /> Add shop
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add shop link</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Shop name</Label>
                    <Input
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Haizhu Mall (Global)"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Shop URL</Label>
                    <Input
                      value={form.url}
                      onChange={(e) => setForm({ ...form, url: e.target.value })}
                      placeholder="https://mall.example.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Region</Label>
                    <Select value={form.region} onValueChange={(v) => setForm({ ...form, region: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["Global", "APAC", "CN", "EU", "US"].map((r) => (
                          <SelectItem key={r} value={r}>{r}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button onClick={addShop}>Add</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent className="space-y-3">
            {shops.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-card/40 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{s.name}</p>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-primary"
                    >
                      {s.url} <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <Badge variant="muted" className="gap-1">
                    <Globe2 className="h-3 w-3" /> {s.region}
                  </Badge>
                  <div className="text-right">
                    <p className="font-mono text-sm font-medium">{formatNumber(s.orders)}</p>
                    <p className="text-[10px] text-muted-foreground">orders</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={s.active}
                      onCheckedChange={(v) =>
                        setShops((arr) => arr.map((x) => (x.id === s.id ? { ...x, active: v } : x)))
                      }
                    />
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => setShops((arr) => arr.filter((x) => x.id !== s.id))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
    </>
  );
}
