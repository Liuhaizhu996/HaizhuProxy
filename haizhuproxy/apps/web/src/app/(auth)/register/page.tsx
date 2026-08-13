"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Lock, User, Gift, ArrowRight, Check } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteCode = searchParams.get("ref") ?? searchParams.get("invite") ?? "";
  const [loading, setLoading] = React.useState(false);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      toast.success("Account created — welcome to HaizhuProxy");
      router.push("/dashboard");
    }, 900);
  };

  return (
    <div>
      <div className="mb-8 lg:hidden">
        <Link href="/">
          <Logo />
        </Link>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight">
        Create your account
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Start redeeming CDKs and extracting proxies in minutes.
      </p>

      {inviteCode && (
        <div className="mt-5 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2.5 text-sm">
          <Gift className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">
            Invitation code{" "}
            <span className="font-mono font-medium text-primary">
              {inviteCode}
            </span>{" "}
            applied — you&apos;ll earn bonus traffic on first CDK redemption.
          </span>
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Full name</Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="name" required placeholder="Alex Chen" className="pl-9" />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              required
              placeholder="you@company.com"
              className="pl-9"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              placeholder="At least 8 characters"
              className="pl-9"
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="invite">Invitation code (optional)</Label>
          <div className="relative">
            <Gift className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="invite"
              defaultValue={inviteCode}
              placeholder="e.g. REF-7F3K9X"
              className="pl-9"
            />
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Checkbox id="terms" required className="mt-0.5" />
          <Label
            htmlFor="terms"
            className="text-xs leading-relaxed text-muted-foreground"
          >
            I agree to the{" "}
            <Link href="/" className="text-primary hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/" className="text-primary hover:underline">
              Privacy Policy
            </Link>
            .
          </Label>
        </div>
        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <div className="mt-6 flex items-center justify-center gap-4 text-xs text-muted-foreground">
        {["No credit card required", "Instant access", "Cancel anytime"].map(
          (t) => (
            <span key={t} className="inline-flex items-center gap-1">
              <Check className="h-3 w-3 text-primary" />
              {t}
            </span>
          )
        )}
      </div>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={<div className="h-4" />}>
      <RegisterForm />
    </React.Suspense>
  );
}
