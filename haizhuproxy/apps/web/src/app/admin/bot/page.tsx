"use client";

import * as React from "react";
import { Bot, Send, Save, Eye, EyeOff, Check, MessageCircle } from "lucide-react";
import { AdminTopbar } from "@/components/admin/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useBotConfig } from "@/components/bot-config-provider";
import { toast } from "sonner";

export default function AdminBotPage() {
  const { config, setConfig } = useBotConfig();
  const [showToken, setShowToken] = React.useState(false);
  const [draft, setDraft] = React.useState(config);

  React.useEffect(() => setDraft(config), [config]);

  const save = () => {
    setConfig(draft);
    toast.success("Telegram bot configuration saved");
  };

  const positions = [
    { value: "bottom-right", label: "Bottom right" },
    { value: "bottom-left", label: "Bottom left" },
  ] as const;

  const accents = [
    { value: "#10B981", label: "Emerald (brand)" },
    { value: "#3B82F6", label: "Blue" },
    { value: "#8B5CF6", label: "Violet" },
    { value: "#F59E0B", label: "Amber" },
  ];

  return (
    <>
      <AdminTopbar title="Telegram Bot" />
      <main className="flex-1 space-y-6 p-4 sm:p-6">
        {/* Status banner */}
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">Support bot</h2>
                  <Badge variant={draft.enabled ? "success" : "muted"}>
                    {draft.enabled ? "Active" : "Disabled"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  @{draft.botUsername || "HaizhuProxyBot"} · floating chat widget on every page
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="enabled" className="text-sm text-muted-foreground">
                {draft.enabled ? "Enabled" : "Disabled"}
              </Label>
              <Switch
                id="enabled"
                checked={draft.enabled}
                onCheckedChange={(v) => setDraft({ ...draft, enabled: v })}
              />
            </div>
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Config form */}
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Bot credentials</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Bot username</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
                    <Input
                      value={draft.botUsername}
                      onChange={(e) => setDraft({ ...draft, botUsername: e.target.value })}
                      placeholder="HaizhuProxyBot"
                      className="pl-7"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Bot token</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        type={showToken ? "text" : "password"}
                        value={draft.botToken}
                        onChange={(e) => setDraft({ ...draft, botToken: e.target.value })}
                        placeholder="123456:ABC-DEF..."
                        className="pr-10 font-mono"
                      />
                      <button
                        onClick={() => setShowToken((s) => !s)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Toggle token visibility"
                      >
                        {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <Button variant="outline">Test</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Obtain a token from{" "}
                    <a
                      href="https://t.me/BotFather"
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline"
                    >
                      @BotFather
                    </a>
                    . Stored encrypted, never exposed to the client in production.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Widget behaviour</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Welcome message</Label>
                  <Textarea
                    rows={3}
                    value={draft.welcomeMessage}
                    onChange={(e) => setDraft({ ...draft, welcomeMessage: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Input placeholder</Label>
                  <Input
                    value={draft.placeholder}
                    onChange={(e) => setDraft({ ...draft, placeholder: e.target.value })}
                  />
                </div>
                <Separator />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Floating position</Label>
                    <Select
                      value={draft.position}
                      onValueChange={(v) => setDraft({ ...draft, position: v as typeof draft.position })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {positions.map((p) => (
                          <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Accent color</Label>
                    <Select
                      value={draft.accentColor}
                      onValueChange={(v) => setDraft({ ...draft, accentColor: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {accents.map((a) => (
                          <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDraft(config)}>Reset</Button>
              <Button onClick={save}>
                <Save className="h-4 w-4" /> Save configuration
              </Button>
            </div>
          </div>

          {/* Live preview */}
          <div className="space-y-6">
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="text-base">Live preview</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className="overflow-hidden rounded-2xl border border-border bg-popover"
                  style={{ ["--bot-accent" as string]: draft.accentColor }}
                >
                  <div className="flex items-center gap-3 border-b border-border bg-card/80 px-4 py-3">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: draft.accentColor }}
                    >
                      <MessageCircle className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {draft.botUsername || "HaizhuProxyBot"}
                      </p>
                      <p className="text-xs" style={{ color: draft.accentColor }}>
                        ● Online now
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3 bg-background/40 p-4">
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-border bg-card px-3.5 py-2 text-sm">
                        {draft.welcomeMessage}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div
                        className="max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2 text-sm text-white"
                        style={{ backgroundColor: draft.accentColor }}
                      >
                        How do I redeem a CDK?
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-t border-border bg-card/80 p-3">
                    <div className="flex-1 rounded-full border border-input bg-background/60 px-4 py-2 text-sm text-muted-foreground">
                      {draft.placeholder}
                    </div>
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: draft.accentColor }}
                    >
                      <Send className="h-4 w-4" />
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Changes apply after saving.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <div className="text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">Webhook ready</p>
                    <p className="mt-1">
                      Inbound messages route to the backend Telegram handler and echo back
                      to the widget in real time.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </>
  );
}
