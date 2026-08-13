"use client";

import * as React from "react";
import { formatBytes } from "@/lib/utils";
import type { TrafficPoint } from "@/lib/types";

/** Lightweight dependency-free SVG area chart for traffic series. */
export function TrafficChart({
  data,
  height = 180,
  className,
}: {
  data: TrafficPoint[];
  height?: number;
  className?: string;
}) {
  const w = 800;
  const h = height;
  const pad = 8;
  if (!data.length) return null;

  const max = Math.max(...data.map((d) => d.egress + d.ingress), 1);
  const stepX = (w - pad * 2) / Math.max(data.length - 1, 1);

  const toPath = (key: "ingress" | "egress") => {
    const pts = data.map((d, i) => {
      const x = pad + i * stepX;
      const y = h - pad - (d[key] / max) * (h - pad * 2);
      return [x, y] as const;
    });
    let d = `M ${pts[0][0]} ${h - pad}`;
    pts.forEach(([x, y]) => (d += ` L ${x} ${y}`));
    d += ` L ${pts[pts.length - 1][0]} ${h - pad} Z`;
    return d;
  };

  const linePath = (key: "ingress" | "egress") => {
    const pts = data.map((d, i) => {
      const x = pad + i * stepX;
      const y = h - pad - (d[key] / max) * (h - pad * 2);
      return [x, y] as const;
    });
    return pts.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`).join(" ");
  };

  const total = data.reduce((a, d) => a + d.egress + d.ingress, 0);

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label="Traffic over time chart"
      >
        <defs>
          <linearGradient id="egressGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.35" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ingressGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--traffic))" stopOpacity="0.22" />
            <stop offset="100%" stopColor="hsl(var(--traffic))" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={toPath("egress")} fill="url(#egressGrad)" />
        <path d={toPath("ingress")} fill="url(#ingressGrad)" />
        <path
          d={linePath("egress")}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={linePath("ingress")}
          fill="none"
          stroke="hsl(var(--traffic))"
          strokeWidth="2"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="mt-3 flex items-center justify-between text-xs">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" />
            <span className="text-muted-foreground">Egress</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-traffic" />
            <span className="text-muted-foreground">Ingress</span>
          </span>
        </div>
        <span className="font-mono text-muted-foreground">
          Total {formatBytes(total)} · 24h
        </span>
      </div>
    </div>
  );
}
