"use client";

import * as React from "react";
import Link from "next/link";
import { Search, MapPin, ArrowRight, Server, Activity } from "lucide-react";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Reveal } from "@/components/site/reveal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CountryFlag } from "@/components/brand/country-flag";
import { StatusDot } from "@/components/brand/status-dot";
import { COUNTRIES } from "@/lib/data";
import { cn, formatNumber } from "@/lib/utils";

export default function LocationsPage() {
  const [query, setQuery] = React.useState("");

  const filtered = COUNTRIES.filter((c) =>
    `${c.name} ${c.code}`.toLowerCase().includes(query.toLowerCase().trim())
  ).sort((a, b) => b.onlineNodes - a.onlineNodes);

  const totalOnline = COUNTRIES.reduce((s, c) => s + c.onlineNodes, 0);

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
                <MapPin className="h-3 w-3" /> Global coverage
              </Badge>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                {formatNumber(totalOnline)} online nodes across {COUNTRIES.length}+ regions
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
                Search by country to see live node counts, average latency, and
                supported proxy types. Coverage is continuously health-checked.
              </p>
            </Reveal>

            <Reveal delay={0.15}>
              <div className="relative mt-8 max-w-xl">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search a country — e.g. United States, Japan, Singapore…"
                  className="h-12 pl-10 text-base"
                  aria-label="Search countries"
                />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Country grid */}
        <section className="pb-20 sm:pb-28">
          <div className="container-tight">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {filtered.length} {filtered.length === 1 ? "country" : "countries"}
              </p>
            </div>

            {filtered.length === 0 ? (
              <Card className="p-12 text-center">
                <MapPin className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm text-muted-foreground">
                  No countries match &ldquo;{query}&rdquo;. Try another search.
                </p>
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((c, i) => (
                  <Reveal key={c.code} delay={Math.min(i * 0.03, 0.2)}>
                    <Card className="h-full p-5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <CountryFlag code={c.code} size={32} />
                          <div>
                            <p className="text-sm font-semibold">{c.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {c.code}
                            </p>
                          </div>
                        </div>
                        <StatusDot status="online" showLabel />
                      </div>

                      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-md bg-secondary/40 py-2.5">
                          <Server className="mx-auto h-3.5 w-3.5 text-muted-foreground" />
                          <p className="mt-1 font-mono text-sm font-semibold">
                            {formatNumber(c.onlineNodes)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">online</p>
                        </div>
                        <div className="rounded-md bg-secondary/40 py-2.5">
                          <Activity className="mx-auto h-3.5 w-3.5 text-muted-foreground" />
                          <p className="mt-1 font-mono text-sm font-semibold">
                            {c.avgLatency}ms
                          </p>
                          <p className="text-[10px] text-muted-foreground">latency</p>
                        </div>
                        <div className="rounded-md bg-secondary/40 py-2.5">
                          <p className="font-mono text-sm font-semibold">
                            {Math.round((c.onlineNodes / c.totalNodes) * 100)}%
                          </p>
                          <p className="text-[10px] text-muted-foreground">uptime</p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {c.types.map((t) => (
                          <Badge key={t} variant="muted" className="capitalize">
                            {t}
                          </Badge>
                        ))}
                      </div>

                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="mt-5 w-full"
                      >
                        <Link href="/register">
                          Extract in {c.name} <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </Card>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
