"use client";

import Link from "next/link";
import { ArrowRight, Globe2, Layers, Zap, ShieldCheck } from "lucide-react";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Reveal } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PRODUCTS, type ProductCard } from "@/lib/data";
import { cn } from "@/lib/utils";

const STATUS_META: Record<ProductCard["status"], { label: string; variant: "success" | "warning" | "muted" }> = {
  available: { label: "Available", variant: "success" },
  limited: { label: "Limited", variant: "warning" },
  "sold-out": { label: "Sold out", variant: "muted" },
};

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 py-2 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-right font-mono text-xs text-foreground">{value}</span>
    </div>
  );
}

export default function ProductsPage() {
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
                <Layers className="h-3 w-3" /> Product catalog
              </Badge>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                A proxy type for every workload
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
                Residential, ISP, datacenter, rotating, dedicated, and prepaid
                traffic packages — all redeemable via CDK, extractable by country,
                and metered in real time.
              </p>
            </Reveal>
          </div>
        </section>

        {/* Product grid */}
        <section className="pb-20 sm:pb-28">
          <div className="container-tight">
            <div className="grid gap-5 lg:grid-cols-2">
              {PRODUCTS.map((p, i) => {
                const status = STATUS_META[p.status];
                return (
                  <Reveal key={p.id} delay={i * 0.04}>
                    <Card
                      className={cn(
                        "relative flex h-full flex-col p-6",
                        p.highlight && "border-primary/40 glow-primary"
                      )}
                    >
                      {p.highlight && (
                        <Badge className="absolute -top-3 left-6">
                          Most popular
                        </Badge>
                      )}
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-semibold">{p.name}</h3>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {p.tagline}
                          </p>
                        </div>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>

                      <div className="mt-5 flex items-end gap-1.5">
                        <span className="font-mono text-3xl font-semibold">
                          {p.price}
                        </span>
                        <span className="mb-1 font-mono text-xs text-muted-foreground">
                          {p.unit}
                        </span>
                      </div>

                      <div className="mt-5 space-y-0">
                        <Spec label="Countries" value={p.countries} />
                        <Spec label="Protocol" value={p.protocol} />
                        <Spec label="Traffic" value={p.traffic} />
                        <Spec label="Duration" value={p.duration} />
                        <Spec label="Concurrency" value={p.concurrency} />
                        <Spec label="Session" value={p.session} />
                      </div>

                      <div className="mt-6 flex gap-2 pt-2">
                        <Button
                          asChild
                          className="flex-1"
                          disabled={p.status === "sold-out"}
                        >
                          <Link href="/register">
                            Get started <ArrowRight className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button asChild variant="outline">
                          <Link href="/pricing">Compare</Link>
                        </Button>
                      </div>
                    </Card>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* Capabilities strip */}
        <section className="border-t border-border py-16">
          <div className="container-tight grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Globe2, title: "195+ countries", desc: "City-level geo-targeting" },
              { icon: Zap, title: "<0.5s response", desc: "Optimized routing layer" },
              { icon: ShieldCheck, title: "99.95% uptime", desc: "Health-checked nodes" },
              { icon: Layers, title: "6 product lines", desc: "One unified console" },
            ].map((f) => (
              <div key={f.title} className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card/40 text-primary">
                  <f.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{f.title}</p>
                  <p className="text-xs text-muted-foreground">{f.desc}</p>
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
