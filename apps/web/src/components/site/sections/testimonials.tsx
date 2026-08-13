"use client";

import { Star } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { TESTIMONIALS } from "@/lib/data";

export function Testimonials() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="absolute inset-0 -z-10 bg-secondary/20" />
      <div className="container-tight">
        <SectionHeading
          eyebrow="Customers"
          title="Trusted by teams that rely on data"
          description="Developers, researchers and growth teams build on HaizhuProxy for speed and reliability."
        />

        <div className="mt-14 grid gap-4 md:grid-cols-2">
          {TESTIMONIALS.map((t, i) => (
            <Reveal key={t.name} delay={(i % 2) * 0.08}>
              <Card className="h-full p-6">
                <div className="flex gap-1">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Star
                      key={s}
                      className={
                        s < t.rating
                          ? "h-4 w-4 fill-traffic text-traffic"
                          : "h-4 w-4 text-muted"
                      }
                    />
                  ))}
                </div>
                <p className="mt-4 text-pretty text-sm leading-relaxed text-foreground/90">
                  “{t.quote}”
                </p>
                <div className="mt-5 flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback>
                      {t.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </div>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
