"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, CheckCircle2, ShoppingBag, Gift, Ticket } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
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
import { SHOPS, CDKS } from "@/lib/data";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";

export default function RedeemPage() {
  const [code, setCode] = React.useState("");
  const [redeemed, setRedeemed] = React.useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setRedeemed(code.trim().toUpperCase());
    toast.success("CDK redeemed — balance updated");
    setCode("");
  };

  const myRedeems = CDKS.filter((c) => c.status === "used").slice(0, 5);

  return (
    <>
      <DashboardTopbar title="Redeem CDK" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Redeem form */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Ticket className="h-4 w-4 text-primary" /> Redeem a code
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={submit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="cdk">CDK code</Label>
                    <Input
                      id="cdk"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="HZP-XXXX-XXXX-XXXX"
                      className="font-mono"
                      autoComplete="off"
                    />
                    <p className="text-xs text-muted-foreground">
                      Codes are case-insensitive. Balance is added instantly.
                    </p>
                  </div>
                  <Button type="submit" size="lg" className="w-full sm:w-auto">
                    <KeyRound className="h-4 w-4" /> Redeem now
                  </Button>
                </form>

                {redeemed && (
                  <div className="mt-5 flex items-center gap-3 rounded-lg border border-success/30 bg-success/5 p-4">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    <div>
                      <p className="text-sm font-medium text-success">
                        Successfully redeemed {redeemed}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        +20 GB traffic added to your balance.
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Purchase shops */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShoppingBag className="h-4 w-4 text-traffic" /> Where to buy CDKs
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {SHOPS.filter((s) => s.active).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/40 p-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{s.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {s.url}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="muted">{s.region}</Badge>
                      <Button asChild size="sm" variant="outline">
                        <a href={s.url} target="_blank" rel="noreferrer">
                          Visit
                        </a>
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar: invite bonus */}
          <div className="space-y-6">
            <Card className="overflow-hidden">
              <div className="bg-primary/5 p-5">
                <Gift className="h-6 w-6 text-primary" />
                <h3 className="mt-3 text-sm font-semibold">Earn free traffic</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Invite friends. When they redeem their first CDK, you both get
                  bonus traffic.
                </p>
              </div>
              <CardContent className="p-5">
                <Button asChild className="w-full" variant="outline">
                  <Link href="/dashboard/invite">View invitation code</Link>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent redemptions</CardTitle>
              </CardHeader>
              <CardContent className="px-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-5">Code</TableHead>
                      <TableHead>Grant</TableHead>
                      <TableHead className="pr-5">Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myRedeems.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="pl-5 font-mono text-xs">
                          {c.code.slice(0, 14)}…
                        </TableCell>
                        <TableCell className="text-xs">{c.grantLabel}</TableCell>
                        <TableCell className="pr-5 text-xs text-muted-foreground">
                          {c.usedAt ? formatDate(c.usedAt) : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
