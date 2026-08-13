"use client";

import { Settings, Globe2, Mail, Shield, Webhook } from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

export default function AdminSettingsPage() {
  return (
    <>
      <AdminTopbar title="Settings" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Globe2 className="h-4 w-4 text-primary" /> Platform
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Platform name</Label>
                <Input defaultValue="HaizhuProxy" />
              </div>
              <div className="space-y-2">
                <Label>Support email</Label>
                <Input defaultValue="support@haizhuproxy.com" />
              </div>
              <div className="space-y-2">
                <Label>Default currency</Label>
                <Input defaultValue="USD" />
              </div>
              <div className="space-y-2">
                <Label>Default traffic unit</Label>
                <Input defaultValue="GB" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => toast.success("Saved")}>Save</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4 text-primary" /> Security & limits
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Default traffic cap (GB)</Label>
                <Input type="number" defaultValue={100} />
              </div>
              <div className="space-y-2">
                <Label>Max concurrent sessions</Label>
                <Input type="number" defaultValue={500} />
              </div>
              <div className="space-y-2">
                <Label>Rate limit (req/min)</Label>
                <Input type="number" defaultValue={600} />
              </div>
            </div>
            <Separator />
            {[
              { t: "Require email verification", d: "New users must verify their email before redeeming", on: true },
              { t: "Block disposable email domains", d: "Reject temp-mail providers at registration", on: true },
              { t: "Auto-suspend on balance abuse", d: "Suspend users exceeding limits 3× in 24h", on: false },
            ].map((s) => (
              <div key={s.t} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{s.t}</p>
                  <p className="text-xs text-muted-foreground">{s.d}</p>
                </div>
                <Switch defaultChecked={s.on} />
              </div>
            ))}
            <div className="flex justify-end">
              <Button onClick={() => toast.success("Saved")}>Save</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Webhook className="h-4 w-4 text-primary" /> Dynamic API
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Upstream proxy API base URL</Label>
                <Input defaultValue="https://api.upstream-provider.com/v1" className="font-mono text-xs" />
              </div>
              <div className="space-y-2">
                <Label>Upstream API key</Label>
                <Input type="password" defaultValue="sk_upstream_••••••••" className="font-mono" />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Dynamic node provisioning</p>
                <p className="text-xs text-muted-foreground">
                  Fetch and allocate nodes on demand from the upstream provider.
                </p>
              </div>
              <Switch defaultChecked />
            </div>
            <div className="flex justify-end">
              <Button onClick={() => toast.success("Saved")}>Save</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-primary" /> Email & notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>SMTP host</Label>
                <Input defaultValue="smtp.haizhuproxy.com" />
              </div>
              <div className="space-y-2">
                <Label>SMTP port</Label>
                <Input defaultValue="587" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => toast.success("Test email sent")}>Send test</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4 text-primary" /> System
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Maintenance mode</p>
              <p className="text-xs text-muted-foreground">
                Temporarily disable user access during upgrades.
              </p>
            </div>
            <Switch />
          </CardContent>
        </Card>
      </main>
    </>
  );
}
