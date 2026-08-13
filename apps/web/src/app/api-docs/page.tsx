"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Terminal, KeyRound, Webhook, ShieldCheck } from "lucide-react";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Reveal } from "@/components/site/reveal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/brand/copy-button";
import { API_CAPABILITIES, type ApiCapability } from "@/lib/data";
import { cn } from "@/lib/utils";

const METHOD_VARIANT: Record<ApiCapability["method"], string> = {
  GET: "border-success/30 bg-success/10 text-success",
  POST: "border-primary/30 bg-primary/10 text-primary",
  PATCH: "border-warning/30 bg-warning/10 text-warning",
  DELETE: "border-destructive/30 bg-destructive/10 text-destructive",
};

const AUTH_VARIANT: Record<ApiCapability["auth"], "muted" | "default" | "warning"> = {
  Public: "muted",
  User: "default",
  Admin: "warning",
};

const CODE_SAMPLE = `# Authenticate with your API key
curl -X POST https://api.haizhuproxy.io/api/v1/proxies/generate \\
  -H "Authorization: Bearer hpk_live_xxxxxxxxxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{
    "country": "US",
    "proxyType": "residential",
    "protocol": "socks5",
    "sessionType": "sticky",
    "quantity": 5,
    "trafficBytes": 1073741824
  }'

# Response
{
  "data": {
    "endpoints": [
      {
        "id": "ep_...",
        "host": "gw.haizhuproxy.io",
        "port": 8000,
        "username": "usr_abc",
        "password": "********"
      }
    ]
  }
}`;

export default function ApiDocsPage() {
  return (
    <>
      <SiteNavbar />
      <main className="pt-16">
        {/* Hero */}
        <section className="relative overflow-hidden py-20 sm:py-28">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-0 grid-bg opacity-[0.3] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]" />
          </div>
          <div className="container-tight">
            <Reveal>
              <Badge variant="default" className="mb-5">
                <Terminal className="h-3 w-3" /> Developer API
              </Badge>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                A REST API to automate your proxy workflow
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
                Generate endpoints, rotate IPs, query usage, and redeem CDKs
                programmatically. Scoped API keys, predictable JSON responses,
                and OpenAPI 3.x documentation.
              </p>
            </Reveal>
            <Reveal delay={0.15}>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/docs">
                    Read the docs <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/register">Get an API key</Link>
                </Button>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Code sample */}
        <section className="pb-16">
          <div className="container-tight">
            <Reveal>
              <Card className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-border bg-card/60 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-destructive/60" />
                    <span className="h-2.5 w-2.5 rounded-full bg-warning/60" />
                    <span className="h-2.5 w-2.5 rounded-full bg-success/60" />
                    <span className="ml-2 font-mono text-xs text-muted-foreground">
                      generate.sh
                    </span>
                  </div>
                  <CopyButton value={CODE_SAMPLE} />
                </div>
                <pre className="overflow-x-auto p-5 text-xs leading-relaxed">
                  <code className="font-mono text-muted-foreground">
                    {CODE_SAMPLE.split("\n").map((line, i) => (
                      <div key={i} className="whitespace-pre">
                        <span className="mr-4 select-none text-muted-foreground/40">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span
                          className={
                            line.startsWith("#")
                              ? "text-muted-foreground/60"
                              : "text-foreground"
                          }
                        >
                          {line}
                        </span>
                      </div>
                    ))}
                  </code>
                </pre>
              </Card>
            </Reveal>
          </div>
        </section>

        {/* Endpoints list */}
        <section className="pb-20 sm:pb-28">
          <div className="container-tight">
            <Reveal>
              <h2 className="text-2xl font-semibold tracking-tight">Endpoints</h2>
            </Reveal>
            <Reveal delay={0.05}>
              <Card className="mt-6 divide-y divide-border/60">
                {API_CAPABILITIES.map((e) => (
                  <div
                    key={e.path + e.method}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <Badge
                      className={cn(
                        "w-fit justify-center font-mono",
                        METHOD_VARIANT[e.method]
                      )}
                    >
                      {e.method}
                    </Badge>
                    <code className="min-w-0 flex-1 font-mono text-sm">
                      {e.path}
                    </code>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{e.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {e.description}
                      </p>
                    </div>
                    <Badge variant={AUTH_VARIANT[e.auth]} className="w-fit">
                      {e.auth}
                    </Badge>
                  </div>
                ))}
              </Card>
            </Reveal>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-border py-16">
          <div className="container-tight grid gap-6 sm:grid-cols-3">
            {[
              {
                icon: KeyRound,
                title: "Scoped API keys",
                desc: "Create read-only or read-write keys. Plaintext shown once; rotate or revoke anytime.",
              },
              {
                icon: Webhook,
                title: "Webhooks",
                desc: "Subscribe to traffic thresholds, CDK redemption, and endpoint expiry events with HMAC signatures.",
              },
              {
                icon: ShieldCheck,
                title: "Rate-limited & audited",
                desc: "Every request is rate-limited and key actions are recorded in an immutable audit log.",
              },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card/40 text-primary">
                  <f.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{f.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
