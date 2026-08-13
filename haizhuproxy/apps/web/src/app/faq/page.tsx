"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, HelpCircle } from "lucide-react";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Reveal } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FAQS } from "@/lib/data";
import { cn } from "@/lib/utils";

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="border-b border-border last:border-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 py-5 text-left"
        aria-expanded={open}
      >
        <span className="text-sm font-medium sm:text-base">{q}</span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>
      <div
        className={cn(
          "grid transition-all duration-300",
          open ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]"
        )}
      >
        <div className="overflow-hidden">
          <p className="text-sm leading-relaxed text-muted-foreground">{a}</p>
        </div>
      </div>
    </div>
  );
}

export default function FaqPage() {
  return (
    <>
      <SiteNavbar />
      <main className="pt-16">
        {/* Hero */}
        <section className="relative overflow-hidden py-20 sm:py-28">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute inset-0 grid-bg opacity-[0.3] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)]" />
          </div>
          <div className="container-tight max-w-3xl">
            <Reveal>
              <Badge variant="default" className="mb-5">
                <HelpCircle className="h-3 w-3" /> FAQ
              </Badge>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Frequently asked questions
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-5 text-pretty text-base text-muted-foreground sm:text-lg">
                Everything about CDK redemption, traffic metering, supported
                protocols, and the invitation program.
              </p>
            </Reveal>
          </div>
        </section>

        {/* FAQ accordion */}
        <section className="pb-20 sm:pb-28">
          <div className="container-tight max-w-3xl">
            <Reveal>
              <Card className="px-6">
                {FAQS.map((f) => (
                  <FaqItem key={f.q} q={f.q} a={f.a} />
                ))}
              </Card>
            </Reveal>

            {/* Still need help */}
            <Reveal delay={0.05}>
              <Card className="mt-8 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold">
                    Still have questions?
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Reach our support team via the in-app Telegram widget —
                    bottom-right of any page.
                  </p>
                </div>
                <Button asChild>
                  <Link href="/register">
                    Get started <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </Card>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
