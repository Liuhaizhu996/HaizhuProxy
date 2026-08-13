"use client";

import { Reveal, SectionHeading } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import { COUNTRIES } from "@/lib/data";
import { CountryFlag } from "@/components/brand/country-flag";
import { formatNumber } from "@/lib/utils";

export function Coverage() {
  const totalNodes = COUNTRIES.reduce((a, c) => a + c.totalNodes, 0);
  const totalOnline = COUNTRIES.reduce((a, c) => a + c.onlineNodes, 0);
  const uptime = (totalOnline / totalNodes) * 100;

  return (
    <section className="relative py-20 sm:py-28">
      <div className="container-tight">
        <SectionHeading
          eyebrow="Global network"
          title="A network you can actually see"
          description="Live node distribution across key regions. Every credential maps to real, monitored infrastructure."
        />

        <Reveal className="mt-14">
          <Card className="overflow-hidden">
            {/* Map-like dotted canvas */}
            <div className="relative h-56 dot-bg bg-card/40 sm:h-72">
              <div className="absolute inset-0 bg-radial-fade opacity-60" />
              {/* Scattered "node" pulses positioned to suggest a world map */}
              {NODE_PINS.map((p, i) => (
                <span
                  key={i}
                  className="absolute"
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-primary opacity-50" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                  </span>
                </span>
              ))}
              <div className="absolute bottom-4 left-4 rounded-lg border border-border bg-background/80 px-4 py-2 backdrop-blur-sm">
                <p className="font-mono text-lg font-semibold text-primary">
                  {formatNumber(totalOnline)}
                </p>
                <p className="text-xs text-muted-foreground">nodes online</p>
              </div>
              <div className="absolute bottom-4 right-4 rounded-lg border border-border bg-background/80 px-4 py-2 text-right backdrop-blur-sm">
                <p className="font-mono text-lg font-semibold text-traffic">
                  {uptime.toFixed(2)}%
                </p>
                <p className="text-xs text-muted-foreground">uptime</p>
              </div>
            </div>

            {/* Region list */}
            <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              {COUNTRIES.slice(0, 8).map((c) => (
                <div
                  key={c.code}
                  className="flex items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="flex items-center gap-3">
                    <CountryFlag code={c.code} size={22} />
                    <div>
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">
                        avg {c.avgLatency}ms
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-semibold text-primary">
                      {formatNumber(c.onlineNodes)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      / {formatNumber(c.totalNodes)} nodes
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}

// Approximate pin positions resembling a world map layout (percent based)
const NODE_PINS = [
  { x: 20, y: 38 }, // US west
  { x: 27, y: 40 }, // US east
  { x: 24, y: 30 }, // CA
  { x: 47, y: 32 }, // UK
  { x: 50, y: 35 }, // DE
  { x: 52, y: 38 }, // FR
  { x: 50, y: 28 }, // NL
  { x: 78, y: 42 }, // JP
  { x: 82, y: 50 }, // AU
  { x: 73, y: 30 }, // KR
  { x: 70, y: 45 }, // HK
  { x: 68, y: 47 }, // SG
  { x: 35, y: 55 }, // BR
  { x: 67, y: 43 }, // IN
];
