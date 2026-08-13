"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Globe2,
  KeyRound,
  Activity,
  Code2,
  Gift,
  Settings,
  Wand2,
  Receipt,
  ChevronLeft,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface NavItem {
  href: string;
  labelKey:
    | "dash.overview"
    | "dash.myProxies"
    | "dash.generator"
    | "dash.redeem"
    | "dash.cdkHistory"
    | "dash.usage"
    | "dash.apiKeys"
    | "dash.referral"
    | "dash.security";
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { href: "/dashboard", labelKey: "dash.overview", icon: LayoutDashboard },
  { href: "/dashboard/proxies", labelKey: "dash.myProxies", icon: Globe2 },
  { href: "/dashboard/generator", labelKey: "dash.generator", icon: Wand2 },
  { href: "/dashboard/redeem", labelKey: "dash.redeem", icon: KeyRound },
  { href: "/dashboard/orders", labelKey: "dash.cdkHistory", icon: Receipt },
  { href: "/dashboard/traffic", labelKey: "dash.usage", icon: Activity },
  { href: "/dashboard/credentials", labelKey: "dash.apiKeys", icon: Code2 },
  { href: "/dashboard/invite", labelKey: "dash.referral", icon: Gift },
  { href: "/dashboard/settings", labelKey: "dash.security", icon: Settings },
];

export function DashboardSidebar() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card/30 lg:flex">
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <Link href="/">
          <Logo />
        </Link>
        <LocaleSwitcher />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              )}
            >
              <item.icon className="h-4 w-4" />
              {t(item.labelKey)}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-border p-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="w-full justify-start text-muted-foreground"
        >
          <Link href="/">
            <ChevronLeft className="h-4 w-4" />
            {t("common.back")}
          </Link>
        </Button>
      </div>
    </aside>
  );
}

export function DashboardMobileNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  return (
    <div className="lg:hidden">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        className="gap-2"
      >
        {t("common.menu")}
      </Button>
      {open && (
        <div className="absolute left-4 right-4 z-40 mt-2 rounded-xl border border-border bg-popover p-2 shadow-xl">
          {NAV.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                  active ? "bg-primary/10 text-primary" : "text-muted-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {t(item.labelKey)}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
