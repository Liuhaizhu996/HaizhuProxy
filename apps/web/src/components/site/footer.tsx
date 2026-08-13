"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Github, Send, Twitter } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { useI18n } from "@/lib/i18n";

export function SiteFooter() {
  const pathname = usePathname();
  const { t } = useI18n();
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
    return null;
  }

  const columns = [
    {
      title: t("footer.product"),
      links: [
        { label: t("nav.products"), href: "/products" },
        { label: t("nav.locations"), href: "/locations" },
        { label: t("nav.pricing"), href: "/pricing" },
        { label: t("footer.console"), href: "/dashboard" },
      ],
    },
    {
      title: t("footer.resources"),
      links: [
        { label: t("footer.documentation"), href: "/docs" },
        { label: t("footer.apiReference"), href: "/api-docs" },
        { label: t("nav.faq"), href: "/faq" },
        { label: t("footer.status"), href: "/#features" },
      ],
    },
    {
      title: t("footer.company"),
      links: [
        { label: t("footer.about"), href: "/" },
        { label: t("footer.contact"), href: "/" },
        { label: t("footer.terms"), href: "/" },
        { label: t("footer.privacy"), href: "/" },
      ],
    },
  ];

  return (
    <footer className="border-t border-border bg-background">
      <div className="container-tight py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              {t("footer.tagline")}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href="https://t.me"
                target="_blank"
                rel="noreferrer"
                aria-label="Telegram"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Send className="h-4 w-4" />
              </a>
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Github className="h-4 w-4" />
              </a>
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Twitter"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <Twitter className="h-4 w-4" />
              </a>
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {col.title}
              </h4>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      href={l.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} HaizhuProxy. {t("footer.rights")}
          </p>
          <div className="flex items-center gap-4">
            <p className="font-mono text-xs text-muted-foreground">
              v1.0.0 · 195+ countries · 99.95% uptime
            </p>
            <LocaleSwitcher />
          </div>
        </div>
      </div>
    </footer>
  );
}
