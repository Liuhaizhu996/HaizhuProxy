"use client";

import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PRICING } from "@/lib/data";

export function Pricing() {
  return (
    <section id="pricing" className="relative py-20 sm:py-28">
      <div className="container-tight">
        <SectionHeading
          eyebrow="Pricing"
          title="Pay only for what you use"
          description="Flexible plans for traffic, ports, static IPs and unlimited bandwidth. Redeem CDKs purchased from any authorized shop."
        />

        <div className="mt-14 grid gap-4 lg:grid-cols-4">
          {PRICING.map((p, i) => (
            <Reveal key={p.name} delay={i * 0.06}>
              <Card
                className={cn(
                  "relative flex h-full flex-col p-6",
                  p.highlight &&
                    "border-primary/50 bg-primary/[0.03] glow-primary"
                )}
              >
                {p.highlight && (
                  <Badge className="absolute -top-3 left-6">Most popular</Badge>
                )}
                <h3 className="text-base font-semibold">{p.name}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{p.tagline}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-semibold">
                    {p.price}
                  </span>
                  <span className="text-sm text-muted-foreground">{p.unit}</span>
                </div>
                <Button
                  asChild
                  variant={p.highlight ? "default" : "outline"}
                  className="mt-5 w-full"
                >
                  <Link href="/register">
                    Get started <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <ul className="mt-6 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </Reveal>
          ))}
        </div>

        <Reveal delay={0.1}>
          <p className="mt-8 text-center text-sm text-muted-foreground">
            Need a custom enterprise plan or unlimited bandwidth?{" "}
            <Link href="/register" className="text-primary hover:underline">
              Talk to sales →
            </Link>
          </p>
        </Reveal>
      </div>
    </section>
  );
}
