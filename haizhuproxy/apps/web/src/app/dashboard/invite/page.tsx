"use client";

import * as React from "react";
import { Gift, Copy, Users, TrendingUp, CheckCircle2, Link2 } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CopyButton } from "@/components/brand/copy-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatDate } from "@/lib/utils";

const REFERRAL_CODE = "REF-HZP7F3K9X";
const INVITE_LINK = `https://haizhuproxy.com/register?ref=${REFERRAL_CODE}`;

const INVITES = [
  { name: "Mira K", email: "mira.k@indiez.dev", status: "redeemed", reward: "2 GB", date: "2026-08-12" },
  { name: "Leo Martin", email: "leo@growthlabs.co", status: "redeemed", reward: "2 GB", date: "2026-07-30" },
  { name: "Sam Patel", email: "sam@indiez.dev", status: "pending", reward: "—", date: "2026-08-10" },
];

export default function InvitePage() {
  const stats = [
    { label: "Total invites", value: "3", icon: Users, accent: "text-primary" },
    { label: "Redeemed", value: "2", icon: CheckCircle2, accent: "text-success" },
    { label: "Bonus earned", value: "4 GB", icon: TrendingUp, accent: "text-traffic" },
  ];

  return (
    <>
      <DashboardTopbar title="Invitations" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Hero */}
        <Card className="overflow-hidden">
          <div className="grid gap-6 p-6 lg:grid-cols-2">
            <div>
              <Badge variant="default" className="gap-1.5">
                <Gift className="h-3 w-3" /> Referral program
              </Badge>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight">
                Invite friends, earn free traffic
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Share your code. When a friend redeems their first CDK, you both
                receive 2 GB of bonus traffic.
              </p>

              <div className="mt-5 space-y-3">
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    Your referral code
                  </p>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={REFERRAL_CODE}
                      className="font-mono"
                    />
                    <CopyButton value={REFERRAL_CODE} label="Copy" />
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    Your invite link
                  </p>
                  <div className="flex items-center gap-2">
                    <Input readOnly value={INVITE_LINK} className="font-mono text-xs" />
                    <CopyButton value={INVITE_LINK} label="Copy" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 self-center">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border border-border bg-card/40 p-4 text-center"
                >
                  <s.icon className={`mx-auto h-5 w-5 ${s.accent}`} />
                  <p className="mt-2 font-mono text-xl font-semibold">{s.value}</p>
                  <p className="text-[10px] text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Invitees */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your invitees</CardTitle>
          </CardHeader>
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">User</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reward</TableHead>
                  <TableHead className="pr-5">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {INVITES.map((u) => (
                  <TableRow key={u.email}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback>
                            {u.name.split(" ").map((n) => n[0]).join("")}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-medium">{u.name}</p>
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.status === "redeemed" ? "success" : "muted"}>
                        {u.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{u.reward}</TableCell>
                    <TableCell className="pr-5 text-xs text-muted-foreground">
                      {formatDate(u.date)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="p-6">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <div className="flex items-center gap-3">
              <Link2 className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium">Share on social</p>
                <p className="text-xs text-muted-foreground">
                  Spread your link across your networks.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => toastCopy()}>
                <Copy className="h-4 w-4" /> Copy link
              </Button>
            </div>
          </div>
        </Card>
      </main>
    </>
  );
}

function toastCopy() {
  import("sonner").then(({ toast }) => toast.success("Invite link copied"));
}
