import { cn } from "@/lib/utils";

export function Logo({
  className,
  showText = true,
}: {
  className?: string;
  showText?: boolean;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="relative flex h-8 w-8 items-center justify-center">
        <svg
          viewBox="0 0 32 32"
          fill="none"
          className="h-8 w-8"
          aria-hidden="true"
        >
          <rect
            x="2"
            y="2"
            width="28"
            height="28"
            rx="8"
            className="fill-primary/15"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          {/* Stylized "H" formed by two proxy routes converging — a node graph mark */}
          <path
            d="M9 22V10M9 16h7M16 22V10"
            stroke="hsl(var(--primary))"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9" cy="10" r="2" fill="hsl(var(--primary))" />
          <circle cx="16" cy="16" r="2" fill="hsl(var(--traffic))" />
          <circle cx="23" cy="22" r="2" fill="hsl(var(--primary))" />
          <path
            d="M16 16l7 6"
            stroke="hsl(var(--primary))"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="2 2"
          />
        </svg>
      </span>
      {showText && (
        <span className="text-base font-semibold tracking-tight">
          Haizhu<span className="text-primary">Proxy</span>
        </span>
      )}
    </div>
  );
}
