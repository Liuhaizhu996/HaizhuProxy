"use client";

import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, ChevronRight } from "lucide-react";
import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DOC_CATEGORIES } from "@/lib/data";

export default function DocArticlePage({
  params,
}: {
  params: { slug: string };
}) {
  const article = React.useMemo(() => {
    for (const cat of DOC_CATEGORIES) {
      const found = cat.articles.find((a) => a.slug === params.slug);
      if (found) return { ...found, category: cat.name };
    }
    return null;
  }, [params.slug]);

  if (!article) {
    notFound();
  }

  return (
    <>
      <SiteNavbar />
      <main className="pt-16">
        <section className="py-16 sm:py-20">
          <div className="container-tight max-w-3xl">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Link href="/docs" className="hover:text-foreground">
                Docs
              </Link>
              <ChevronRight className="h-3 w-3" />
              <span>{article.category}</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-foreground">{article.title}</span>
            </nav>

            <Badge variant="muted" className="mt-6">
              {article.category}
            </Badge>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              {article.title}
            </h1>
            <p className="mt-3 text-muted-foreground">{article.description}</p>
            <p className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
              <Clock className="h-3 w-3" /> {article.readMins} min read
            </p>

            {/* Article body (preview content) */}
            <Card className="mt-8 space-y-4 p-6 sm:p-8">
              <div className="prose-invert max-w-none space-y-4 text-sm leading-relaxed text-muted-foreground">
                <p>
                  This article is part of the HaizhuProxy documentation preview.
                  In production, full markdown content is rendered here from the
                  content store, with live code samples, embedded diagrams, and
                  an interactive console for trying the described flow.
                </p>
                <h2 className="pt-2 text-lg font-semibold text-foreground">
                  Overview
                </h2>
                <p>
                  {article.description} The guide walks through the recommended
                  workflow, configuration options, and common pitfalls. Each
                  step is runnable against your own account using the console or
                  the REST API.
                </p>
                <h2 className="pt-2 text-lg font-semibold text-foreground">
                  Next steps
                </h2>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>Sign in to your console to apply this guide hands-on.</li>
                  <li>Review the API reference for programmatic access.</li>
                  <li>Contact support via the in-app Telegram widget if blocked.</li>
                </ul>
              </div>

              <div className="border-t border-border pt-5">
                <Link
                  href="/docs"
                  className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" /> Back to documentation
                </Link>
              </div>
            </Card>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
