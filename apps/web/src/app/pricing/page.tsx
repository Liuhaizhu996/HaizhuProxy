"use client";

import Link from "next/link";
import { Check, ArrowRight, Minus } from "lucide-react";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Pricing } from "@/components/site/sections/pricing";
import { Reveal } from "@/components/site/reveal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const COMPARE = [
  { feature: "Success rate", core: "99.5%", premium: "99.95%", isp: "99.9%", port: "99.9%" },
  { feature: "Concurrent sessions", core: "Limited", premium: "Unlimited", isp: "Dedicated", port: "Multi-port" },
  { feature: "Response time", core: "<0.5s", premium: "<0.5s", isp: "<0.5s", port: "<0.5s" },
  { feature: "City-level targeting", core: true, premium: true, isp: true, port: true },
  { feature: "Rotating & sticky", core: true, premium: true, isp: false, port: true },
  { feature: "Sub-account allocation", core: false, premium: true, isp: false, port: false },
  { feature: "Priority routing", core: false, premium: true, isp: true, port: false },
  { feature: "Unlimited traffic", core: false, premium: false, isp: true, port: true },
];

function Cell({ v }: { v: string | boolean }) {
  if (typeof v === "boolean")
    return v ? (
      <Check className="mx-auto h-4 w-4 text-primary" />
    ) : (
      <Minus className="mx-auto h-4 w-4 text-muted" />
    );
  return <span className="font-mono text-sm">{v}</span>;
}

export default function PricingPage() {
  return (
    <>
      <SiteNavbar />
      <main className="pt-16">
        <Pricing />

        <section className="py-20 sm:py-28">
          <div className="container-tight">
            <Reveal>
              <h2 className="text-center text-3xl font-semibold tracking-tight">
                Compare plans
              </h2>
            </Reveal>
            <Reveal delay={0.05}>
              <Card className="mt-10 overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="p-4 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            Feature
                          </th>
                          <th className="p-4 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            Core Residential
                          </th>
                          <th className="bg-primary/5 p-4 text-center text-xs font-medium uppercase tracking-wider text-primary">
                            Premium Residential
                          </th>
                          <th className="p-4 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            Static ISP
                          </th>
                          <th className="p-4 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            Unlimited Port
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {COMPARE.map((row) => (
                          <tr key={row.feature} className="border-b border-border/60">
                            <td className="p-4 font-medium">{row.feature}</td>
                            <td className="p-4 text-center"><Cell v={row.core} /></td>
                            <td className="bg-primary/5 p-4 text-center"><Cell v={row.premium} /></td>
                            <td className="p-4 text-center"><Cell v={row.isp} /></td>
                            <td className="p-4 text-center"><Cell v={row.port} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="mt-10 text-center">
                <Button asChild size="lg">
                  <Link href="/register">
                    Get started now <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
