"use client";

import {
  Globe2,
  Gauge,
  ShieldCheck,
  Code2,
  Repeat,
  MapPin,
  KeyRound,
  Activity,
} from "lucide-react";
import { Reveal, SectionHeading } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";

const FEATURES = [
  {
    icon: Globe2,
    title: "195+ country coverage",
    desc: "Residential, ISP, datacenter and mobile pools across every major region with city-level geotargeting.",
  },
  {
    icon: Gauge,
    title: "Sub-0.5s response",
    desc: "Edge-optimized routing keeps latency low and success rates above 99.95%, even under heavy concurrency.",
  },
  {
    icon: KeyRound,
    title: "CDK redemption",
    desc: "Buy a code from any authorized shop, redeem it in your console, and balance lands instantly.",
  },
  {
    icon: Activity,
    title: "Real-time traffic metering",
    desc: "Live ingress/egress monitoring with per-credential caps, balance limits and expiry enforcement.",
  },
  {
    icon: Code2,
    title: "Dynamic API access",
    desc: "Programmatically extract proxies, rotate IPs and query usage with signed API credentials.",
  },
  {
    icon: Repeat,
    title: "Rotating & sticky sessions",
    desc: "Switch IPs per request or hold a sticky session for as long as your workflow requires.",
  },
  {
    icon: MapPin,
    title: "City-level targeting",
    desc: "Free, accurate city geolocation to meet regional scraping and ad-verification requirements.",
  },
  {
    icon: ShieldCheck,
    title: "No-logs privacy",
    desc: "We never store or track browsing history. Your activity and data remain strictly confidential.",
  },
];

export function Features() {
  return (
    <section id="features" className="relative py-20 sm:py-28">
      <div className="container-tight">
        <SectionHeading
          eyebrow="Infrastructure"
          title="Everything you need to collect data at scale"
          description="A complete proxy platform engineered for reliability, speed, and developer ergonomics."
        />

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 4) * 0.05}>
              <Card className="group h-full p-6 transition-colors hover:border-primary/40">
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-primary/5 text-primary transition-colors group-hover:bg-primary/10">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {f.desc}
                </p>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
