"use client";

import { Reveal, SectionHeading } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import {
  Search,
  ShoppingCart,
  ShieldCheck,
  TrendingUp,
  Plane,
  Bot,
} from "lucide-react";

const CASES = [
  {
    icon: Search,
    title: "Web scraping",
    desc: "Ethically sourced residential IPs keep data-collection tasks running with high success rates and continuous rotation.",
    accent: "from-primary/20 to-transparent",
  },
  {
    icon: TrendingUp,
    title: "SEO monitoring",
    desc: "Track SERPs and competitor rankings from accurate geographic locations without IP-based skew.",
    accent: "from-traffic/20 to-transparent",
  },
  {
    icon: ShoppingCart,
    title: "E-commerce",
    desc: "Gather pricing, product details and stock data across regions to stay competitive in every market.",
    accent: "from-primary/20 to-transparent",
  },
  {
    icon: ShieldCheck,
    title: "Brand protection",
    desc: "Continuously collect public data on infringement and piracy to protect your brand at scale.",
    accent: "from-traffic/20 to-transparent",
  },
  {
    icon: Plane,
    title: "Travel fare aggregation",
    desc: "Pull fare and availability data from multiple regions to build accurate travel comparison engines.",
    accent: "from-primary/20 to-transparent",
  },
  {
    icon: Bot,
    title: "AI & automation",
    desc: "Feed data pipelines and AI agents with clean, geo-accurate public data and unlimited bandwidth options.",
    accent: "from-traffic/20 to-transparent",
  },
];

export function UseCases() {
  return (
    <section id="use-cases" className="relative py-20 sm:py-28">
      <div className="container-tight">
        <SectionHeading
          eyebrow="Use cases"
          title="Built for diverse business needs"
          description="From market research to AI development — HaizhuProxy powers compliant data access everywhere."
        />

        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CASES.map((c, i) => (
            <Reveal key={c.title} delay={(i % 3) * 0.06}>
              <Card className="group relative h-full overflow-hidden p-6">
                <div
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${c.accent} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
                />
                <div className="relative">
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-primary">
                    <c.icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-semibold">{c.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {c.desc}
                  </p>
                </div>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
