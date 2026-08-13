import { cn } from "@/lib/utils";

type Status = "online" | "offline" | "maintenance" | "active" | "expired" | "suspended";

const map: Record<Status, { color: string; label: string }> = {
  online: { color: "bg-success", label: "Online" },
  active: { color: "bg-success", label: "Active" },
  maintenance: { color: "bg-warning", label: "Maintenance" },
  offline: { color: "bg-muted-foreground", label: "Offline" },
  expired: { color: "bg-muted-foreground", label: "Expired" },
  suspended: { color: "bg-destructive", label: "Suspended" },
};

export function StatusDot({
  status,
  pulse = true,
  showLabel = false,
  className,
}: {
  status: Status;
  pulse?: boolean;
  showLabel?: boolean;
  className?: string;
}) {
  const { color, label } = map[status];
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className="relative flex h-2 w-2">
        {pulse && status !== "offline" && status !== "expired" && (
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-pulse-ring rounded-full opacity-60",
              color
            )}
          />
        )}
        <span className={cn("relative inline-flex h-2 w-2 rounded-full", color)} />
      </span>
      {showLabel && (
        <span className="text-xs text-muted-foreground">{label}</span>
      )}
    </span>
  );
}
