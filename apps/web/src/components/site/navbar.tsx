"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/products", key: "nav.products" },
  { href: "/locations", key: "nav.locations" },
  { href: "/pricing", key: "nav.pricing" },
  { href: "/api-docs", key: "nav.api" },
  { href: "/docs", key: "nav.docs" },
  { href: "/faq", key: "nav.faq" },
] as const;

export function SiteNavbar() {
  const pathname = usePathname();
  const { t } = useI18n();
  const [scrolled, setScrolled] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Hide global navbar inside console/admin app shells
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled
          ? "border-b border-border/80 bg-background/80 backdrop-blur-xl"
          : "border-b border-transparent"
      )}
    >
      <nav className="container-tight flex h-16 items-center justify-between">
        <Link href="/" className="shrink-0">
          <Logo />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {t(item.key)}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-1 md:flex">
          <LocaleSwitcher />
          <Button asChild variant="ghost" size="sm">
            <Link href="/login">{t("common.signin")}</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/register">{t("common.getStarted")}</Link>
          </Button>
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <LocaleSwitcher />
          <button
            className="rounded-md p-2 text-muted-foreground"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={t("common.menu")}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-border bg-background/95 backdrop-blur-xl md:hidden">
          <div className="container-tight flex flex-col gap-1 py-4">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {t(item.key)}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  {t("common.signin")}
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register" onClick={() => setMobileOpen(false)}>
                  {t("common.getStarted")}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
