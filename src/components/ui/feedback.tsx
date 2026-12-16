import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/icons";

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={cn("animate-spin", className)}
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-md bg-sec/90", className)} aria-hidden>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-[var(--skeleton-shine)] to-transparent" />
    </div>
  );
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} className={cn("h-3.5", index === lines - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        compact ? "px-4 py-8" : "px-6 py-14",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-sec text-soft">
        <Icon name={icon} size={22} />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-fg">{title}</p>
        {description && <p className="max-w-sm text-[13px] leading-5 text-mute">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  message = "دریافت اطلاعات ناموفق بود.",
  description,
  onRetry,
  className,
}: {
  message?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-14 text-center",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-bad-soft text-bad">
        <Icon name="alert" size={22} />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-fg">{message}</p>
        {description && <p className="max-w-sm text-[13px] leading-5 text-mute">{description}</p>}
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-card px-3 py-2 text-[13px] font-medium text-fg2 transition hover:border-brand/40 hover:text-brand"
        >
          <Icon name="refresh" size={15} />
          تلاش دوباره
        </button>
      )}
    </div>
  );
}

const ALERT_TONES = {
  info: "border-info/25 bg-info-soft text-info",
  success: "border-ok/25 bg-ok-soft text-ok",
  warning: "border-warn/25 bg-warn-soft text-warn",
  danger: "border-bad/25 bg-bad-soft text-bad",
} as const;

const ALERT_ICONS = {
  info: "info",
  success: "checkCircle",
  warning: "alert",
  danger: "alert",
} as const;

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: keyof typeof ALERT_TONES;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border px-3.5 py-3",
        ALERT_TONES[tone],
        className,
      )}
    >
      <Icon name={ALERT_ICONS[tone]} size={18} className="mt-0.5 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <p className="text-[13px] font-semibold">{title}</p>}
        {children && <div className="text-[13px] leading-5 opacity-90">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = "brand",
  className,
}: {
  value: number;
  max?: number;
  tone?: "brand" | "success" | "warning" | "danger";
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const background = { brand: "bg-brand", success: "bg-ok", warning: "bg-warn", danger: "bg-bad" }[
    tone
  ];
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-sec", className)}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", background)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
