"use client";

import Link from "next/link";
import { Reveal, SectionHeading } from "@/components/site/reveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShoppingBag, KeyRound, Download, Activity } from "lucide-react";
import { COUNTRIES } from "@/lib/data";
import { CountryFlag } from "@/components/brand/country-flag";

const STEPS = [
  {
    icon: ShoppingBag,
    title: "Purchase a CDK",
    desc: "Buy a redemption code from any authorized shop — traffic, ISP IPs, ports, or unlimited bandwidth.",
  },
  {
    icon: KeyRound,
    title: "Redeem in console",
    desc: "Sign in and paste your CDK. Granted traffic, ports or IPs are added to your balance instantly.",
  },
  {
    icon: Download,
    title: "Extract proxies",
    desc: "Filter by country, type and protocol, then extract credentials or pull a dynamic endpoint via API.",
  },
  {
    icon: Activity,
    title: "Monitor & scale",
    desc: "Track live traffic, enforce balance limits, and scale concurrency as your tasks grow.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="relative py-20 sm:py-28">
      <div className="absolute inset-0 -z-10 bg-secondary/20" />
      <div className="container-tight">
        <SectionHeading
          eyebrow="How it works"
          title="From CDK to proxy in four steps"
          description="No contracts, no waiting. Buy a code, redeem it, and start routing traffic in under a minute."
        />

        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.06}>
              <Card className="relative h-full p-6">
                <span className="absolute right-5 top-5 font-mono text-3xl font-semibold text-border">
                  0{i + 1}
                </span>
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <s.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {s.desc}
                </p>
              </Card>
            </Reveal>
          ))}
        </div>

        {/* Country availability strip */}
        <Reveal delay={0.1} className="mt-14">
          <Card className="overflow-hidden p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-lg font-semibold">
                  Available across {COUNTRIES.length}+ key regions
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Free city-level geotargeting on every plan.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/nodes">Browse all nodes</Link>
              </Button>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {COUNTRIES.map((c) => (
                <Badge key={c.code} variant="muted" className="gap-1.5 py-1">
                  <CountryFlag code={c.code} size={14} />
                  {c.name}
                  <span className="text-primary">{c.onlineNodes}</span>
                </Badge>
              ))}
            </div>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}
