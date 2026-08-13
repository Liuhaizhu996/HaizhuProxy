"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/site/reveal";
import { Button } from "@/components/ui/button";

export function CtaBanner() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="container-tight">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-primary/[0.04] p-10 text-center sm:p-16">
            <div className="pointer-events-none absolute inset-0 -z-10 grid-bg opacity-20 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,black,transparent)]" />
            <div className="pointer-events-none absolute left-1/2 top-0 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-primary/60 to-transparent" />
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              Get residential proxies instantly
              <br className="hidden sm:block" /> and unlock the web data you need
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Join thousands of developers and teams routing through
              HaizhuProxy. Redeem your first CDK in under a minute.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/register">
                  Create free account <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
