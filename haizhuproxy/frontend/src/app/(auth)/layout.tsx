import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ShieldCheck, Zap, Globe2, KeyRound } from "lucide-react";

const POINTS = [
  { icon: Zap, title: "Instant CDK redemption", desc: "Balance lands in seconds" },
  { icon: Globe2, title: "195+ countries", desc: "City-level targeting" },
  { icon: KeyRound, title: "Dynamic API", desc: "Signed credential access" },
  { icon: ShieldCheck, title: "No-logs privacy", desc: "Activity stays confidential" },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand showcase */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-card/30 p-10 lg:flex">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 grid-bg opacity-30" />
          <div className="absolute inset-0 bg-radial-fade" />
        </div>
        <Link href="/" className="w-fit">
          <Logo />
        </Link>
        <div className="my-auto max-w-md">
          <h2 className="text-balance text-3xl font-semibold tracking-tight">
            The proxy network built for{" "}
            <span className="text-gradient-primary">data teams</span>
          </h2>
          <p className="mt-4 text-muted-foreground">
            Redeem CDKs, extract proxies in any country, and meter traffic in
            real time — all from one console.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4">
            {POINTS.map((p) => (
              <div
                key={p.title}
                className="rounded-xl border border-border bg-background/40 p-4"
              >
                <p.icon className="h-5 w-5 text-primary" />
                <p className="mt-2 text-sm font-medium">{p.title}</p>
                <p className="text-xs text-muted-foreground">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          © {new Date().getFullYear()} HaizhuProxy · 6,790 nodes online
        </p>
      </div>

      {/* Form side */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}
