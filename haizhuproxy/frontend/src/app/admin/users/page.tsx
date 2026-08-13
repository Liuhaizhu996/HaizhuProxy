"use client";

import * as React from "react";
import { Search, MoreHorizontal, Ban, CheckCircle2, Trash2, UserCog } from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ADMIN_USERS } from "@/lib/data";
import { formatBytes, formatDate } from "@/lib/utils";
import { StatusDot } from "@/components/brand/status-dot";

const PLAN_BADGE = {
  free: "muted",
  starter: "secondary",
  pro: "default",
  enterprise: "warning",
} as const;

export default function AdminUsersPage() {
  const [query, setQuery] = React.useState("");
  const filtered = ADMIN_USERS.filter(
    (u) =>
      u.name.toLowerCase().includes(query.toLowerCase()) ||
      u.email.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <AdminTopbar title="Users" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search users…"
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">Export</Button>
              <Button size="sm">Add user</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">User</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Traffic used</TableHead>
                  <TableHead>CDKs</TableHead>
                  <TableHead>Invited by</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((u) => {
                  const pct = (u.trafficUsed / u.trafficLimit) * 100;
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="pl-5">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            <AvatarFallback>
                              {u.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium">{u.name}</p>
                            <p className="text-xs text-muted-foreground">{u.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={PLAN_BADGE[u.plan]} className="capitalize">
                          {u.plan}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <StatusDot
                          status={
                            u.status === "active" ? "active" : "suspended"
                          }
                          showLabel
                        />
                      </TableCell>
                      <TableCell>
                        <div className="w-32">
                          <Progress
                            value={pct}
                            className="h-1.5"
                            indicatorClassName={pct > 85 ? "bg-traffic" : undefined}
                          />
                          <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                            {formatBytes(u.trafficUsed)} / {formatBytes(u.trafficLimit)}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{u.redeemCount}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {u.invitedBy}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(u.joinedAt)}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem>
                              <UserCog className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <CheckCircle2 className="h-4 w-4" /> Activate
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem destructive>
                              <Ban className="h-4 w-4" /> Suspend
                            </DropdownMenuItem>
                            <DropdownMenuItem destructive>
                              <Trash2 className="h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
