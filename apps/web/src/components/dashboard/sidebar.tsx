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
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/proxies", label: "My Proxies", icon: Globe2 },
  { href: "/dashboard/generator", label: "Proxy Generator", icon: Wand2 },
  { href: "/dashboard/redeem", label: "Redeem CDK", icon: KeyRound },
  { href: "/dashboard/orders", label: "CDK History", icon: Receipt },
  { href: "/dashboard/traffic", label: "Usage", icon: Activity },
  { href: "/dashboard/credentials", label: "API Keys", icon: Code2 },
  { href: "/dashboard/invite", label: "Referral", icon: Gift },
  { href: "/dashboard/settings", label: "Account Security", icon: Settings },
];

export function DashboardSidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card/30 lg:flex">
      <div className="flex h-16 items-center border-b border-border px-5">
        <Link href="/">
          <Logo />
        </Link>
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
              {item.label}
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
            Back to site
          </Link>
        </Button>
      </div>
    </aside>
  );
}

export function DashboardMobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  return (
    <div className="lg:hidden">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen((o) => !o)}
        className="gap-2"
      >
        Menu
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
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
