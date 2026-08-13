"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  KeyRound,
  Globe2,
  ShoppingBag,
  Activity,
  Bot,
  Settings,
  ChevronLeft,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  href: string;
  labelKey:
    | "admin.dashboard"
    | "admin.users"
    | "admin.cdk"
    | "admin.nodes"
    | "admin.shops"
    | "admin.traffic"
    | "admin.bot"
    | "admin.settings";
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { href: "/admin", labelKey: "admin.dashboard", icon: LayoutDashboard },
  { href: "/admin/users", labelKey: "admin.users", icon: Users },
  { href: "/admin/cdk", labelKey: "admin.cdk", icon: KeyRound },
  { href: "/admin/nodes", labelKey: "admin.nodes", icon: Globe2 },
  { href: "/admin/shops", labelKey: "admin.shops", icon: ShoppingBag },
  { href: "/admin/traffic", labelKey: "admin.traffic", icon: Activity },
  { href: "/admin/bot", labelKey: "admin.bot", icon: Bot },
  { href: "/admin/settings", labelKey: "admin.settings", icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card/30 lg:flex">
      <div className="flex h-16 items-center justify-between gap-2 border-b border-border px-5">
        <Logo />
        <Badge variant="warning" className="gap-1">
          <ShieldCheck className="h-3 w-3" /> {t("admin.badge")}
        </Badge>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/admin" && pathname.startsWith(item.href));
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
      <div className="space-y-2 border-t border-border p-3">
        <LocaleSwitcher className="w-full justify-center" />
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

export function AdminMobileNav() {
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
        <ShieldCheck className="h-4 w-4 text-warning" /> {t("admin.menu")}
      </Button>
      {open && (
        <div className="absolute left-4 right-4 z-40 mt-2 rounded-xl border border-border bg-popover p-2 shadow-xl">
          {NAV.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/admin" && pathname.startsWith(item.href));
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
