"use client";

import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/numbers";

export interface HorizontalBarItem {
  id: string;
  label: string;
  value: number;
  hint?: string;
  color?: string;
  muted?: boolean;
}

export interface HorizontalBarChartProps {
  items: HorizontalBarItem[];
  max?: number;
  valueFormat?: (value: number) => string;
  ariaLabel?: string;
  emptyLabel?: string;
  className?: string;
}

/**
 * RTL-friendly horizontal bar chart: labels and values sit on the right and
 * bars grow leftwards, which reads naturally inside the Persian layout.
 */
export function HorizontalBarChart({
  items,
  max,
  valueFormat = formatNumber,
  ariaLabel = "نمودار میله‌ای افقی",
  emptyLabel = "داده‌ای برای نمایش وجود ندارد",
  className,
}: HorizontalBarChartProps) {
  const settledMax = Math.max(max ?? 0, ...items.map((item) => item.value), 1);

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      dir="rtl"
      className={cn("flex w-full flex-col gap-4", className)}
    >
      {items.length === 0 && (
        <p className="py-8 text-center text-[12.5px] text-mute">{emptyLabel}</p>
      )}

      {items.map((item, index) => {
        const pct = Math.max(0, Math.min(100, (item.value / settledMax) * 100));
        const color = item.muted ? "var(--chart-muted)" : (item.color ?? "var(--chart-1)");
        return (
          <div key={item.id} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="flex min-w-0 items-baseline gap-2">
                <span
                  className={cn(
                    "truncate text-[12.5px] font-medium",
                    item.muted ? "text-mute" : "text-fg2",
                  )}
                >
                  {item.label}
                </span>
                {item.hint && <span className="shrink-0 text-[11px] text-soft">{item.hint}</span>}
              </span>
              <span
                className={cn(
                  "shrink-0 text-[12px] font-semibold tabular",
                  item.muted ? "text-mute" : "text-fg",
                )}
              >
                {valueFormat(item.value)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-sec">
              <div
                className="h-full origin-right rounded-full"
                style={{
                  width: `${pct}%`,
                  background: color,
                  animation: "bar-grow 700ms cubic-bezier(0.22, 1, 0.36, 1) both",
                  animationDelay: `${index * 60}ms`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
