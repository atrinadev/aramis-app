import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Tone = "neutral" | "brand" | "success" | "warning" | "danger" | "info" | "violet";

const TONES: Record<Tone, string> = {
  neutral: "bg-sec text-mute",
  brand: "bg-brand-soft text-brand",
  success: "bg-ok-soft text-ok",
  warning: "bg-warn-soft text-warn",
  danger: "bg-bad-soft text-bad",
  info: "bg-info-soft text-info",
  violet: "bg-[var(--tint)] text-[var(--chart-4)]",
};

const DOTS: Record<Tone, string> = {
  neutral: "bg-soft",
  brand: "bg-brand",
  success: "bg-ok",
  warning: "bg-warn",
  danger: "bg-bad",
  info: "bg-info",
  violet: "bg-chart-4",
};

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", DOTS[tone])} />}
      {children}
    </span>
  );
}

export function Dot({ tone = "neutral", className }: { tone?: Tone; className?: string }) {
  return <span className={cn("size-2 shrink-0 rounded-full", DOTS[tone], className)} />;
}
