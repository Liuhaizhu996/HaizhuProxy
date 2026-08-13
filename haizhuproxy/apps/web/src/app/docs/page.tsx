"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Search, Clock, ArrowRight, FileText } from "lucide-react";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Reveal } from "@/components/site/reveal";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { DOC_CATEGORIES } from "@/lib/data";

export default function DocsPage() {
  const [query, setQuery] = React.useState("");

  const categories = DOC_CATEGORIES.map((cat) => ({
    ...cat,
    articles: cat.articles.filter((a) =>
      `${a.title} ${a.description}`.toLowerCase().includes(query.toLowerCase().trim())
    ),
  })).filter((c) => c.articles.length > 0);

  const totalArticles = DOC_CATEGORIES.reduce(
    (s, c) => s + c.articles.length,
    0
  );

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
                <BookOpen className="h-3 w-3" /> Documentation
              </Badge>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
                Everything you need to build with HaizhuProxy
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-5 max-w-2xl text-pretty text-base text-muted-foreground sm:text-lg">
                Guides, references, and recipes for CDK redemption, proxy
                extraction, the REST API, and traffic metering.
              </p>
            </Reveal>

            <Reveal delay={0.15}>
              <div className="relative mt-8 max-w-xl">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${totalArticles} articles…`}
                  className="h-12 pl-10 text-base"
                  aria-label="Search documentation"
                />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Article categories */}
        <section className="pb-20 sm:pb-28">
          <div className="container-tight space-y-12">
            {categories.length === 0 ? (
              <Card className="p-12 text-center">
                <FileText className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm text-muted-foreground">
                  No articles match &ldquo;{query}&rdquo;.
                </p>
              </Card>
            ) : (
              categories.map((cat, idx) => (
                <Reveal key={cat.name} delay={idx * 0.04}>
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight">
                      {cat.name}
                    </h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {cat.articles.map((a) => (
                        <Link
                          key={a.slug}
                          href={`/docs/${a.slug}`}
                          className="group block"
                        >
                          <Card className="h-full p-5 transition-colors hover:border-primary/40">
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-semibold group-hover:text-primary">
                                {a.title}
                              </p>
                              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                            </div>
                            <p className="mt-2 text-xs text-muted-foreground">
                              {a.description}
                            </p>
                            <p className="mt-4 inline-flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                              <Clock className="h-3 w-3" /> {a.readMins} min read
                            </p>
                          </Card>
                        </Link>
                      ))}
                    </div>
                  </div>
                </Reveal>
              ))
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
