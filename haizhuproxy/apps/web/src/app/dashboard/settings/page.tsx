"use client";

import * as React from "react";
import { User, Mail, Lock, Bell, Shield, Monitor, Smartphone, Laptop, LogOut } from "lucide-react";
import { DashboardTopbar } from "@/components/dashboard/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";

interface Session {
  id: string;
  device: "desktop" | "mobile" | "laptop";
  name: string;
  location: string;
  ip: string;
  lastActive: string;
  current: boolean;
}

const SESSIONS: Session[] = [
  { id: "s1", device: "laptop", name: "MacBook Pro · Chrome", location: "Singapore", ip: "203.0.113.42", lastActive: "Active now", current: true },
  { id: "s2", device: "desktop", name: "Windows · Edge", location: "Tokyo, JP", ip: "198.51.100.7", lastActive: "2h ago", current: false },
  { id: "s3", device: "mobile", name: "iPhone · Safari", location: "Singapore", ip: "203.0.113.42", lastActive: "1d ago", current: false },
];

const DEVICE_ICON = { desktop: Monitor, laptop: Laptop, mobile: Smartphone };

export default function SettingsPage() {
  const save = () => toast.success("Settings saved");

  return (
    <>
      <DashboardTopbar title="Account Security" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-primary" /> Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="text-lg">AC</AvatarFallback>
              </Avatar>
              <Button variant="outline" size="sm">
                Change avatar
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Full name</Label>
                <Input defaultValue="Alex Chen" />
              </div>
              <div className="space-y-2">
                <Label>Company</Label>
                <Input defaultValue="Dataworks" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input defaultValue="alex@dataworks.io" className="pl-9" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Phone (optional)</Label>
                <Input defaultValue="+1 555 0100" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={save}>Save changes</Button>
            </div>
          </CardContent>
        </Card>

        {/* Security */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="h-4 w-4 text-primary" /> Security
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Current password</Label>
                <Input type="password" placeholder="••••••••" />
              </div>
              <div className="hidden sm:block" />
              <div className="space-y-2">
                <Label>New password</Label>
                <Input type="password" placeholder="••••••••" />
              </div>
              <div className="space-y-2">
                <Label>Confirm new password</Label>
                <Input type="password" placeholder="••••••••" />
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Two-factor authentication</p>
                <p className="text-xs text-muted-foreground">
                  Add an extra layer of security with TOTP.
                </p>
              </div>
              <Switch />
            </div>
            <div className="flex justify-end">
              <Button onClick={save}>Update password</Button>
            </div>
          </CardContent>
        </Card>

        {/* Sessions & devices */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <Monitor className="h-4 w-4 text-primary" /> Sessions & devices
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => toast.info("Signed out other devices")}>
              <LogOut className="h-4 w-4" /> Sign out all others
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {SESSIONS.map((s) => {
              const Icon = DEVICE_ICON[s.device];
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card/40 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary/60">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {s.name}
                        {s.current && (
                          <Badge variant="success" className="ml-2">Current</Badge>
                        )}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {s.location} · {s.ip} · {s.lastActive}
                      </p>
                    </div>
                  </div>
                  {!s.current && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0 text-destructive hover:text-destructive"
                      onClick={() => toast.success("Session revoked")}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="h-4 w-4 text-primary" /> Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { t: "Low balance alerts", d: "Notify me when traffic balance drops below 10%" },
              { t: "CDK redemption receipts", d: "Email me when a CDK is redeemed" },
              { t: "Node status changes", d: "Alert me when a node goes offline" },
              { t: "Product updates", d: "Occasional news about new features" },
            ].map((n, i) => (
              <div key={n.t} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{n.t}</p>
                  <p className="text-xs text-muted-foreground">{n.d}</p>
                </div>
                <Switch defaultChecked={i < 2} />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Danger zone */}
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <Shield className="h-4 w-4" /> Danger zone
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Delete account</p>
                <p className="text-xs text-muted-foreground">
                  Permanently delete your account and all data.
                </p>
              </div>
              <Button variant="destructive" size="sm">
                Delete account
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
