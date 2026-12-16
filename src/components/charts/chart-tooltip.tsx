import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
  muted?: boolean;
}

export function ChartTooltip({
  title,
  rows,
  className,
  style,
}: {
  title?: string;
  rows: TooltipRow[];
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute z-20 min-w-[132px] rounded-lg border border-line bg-card px-3 py-2 text-start shadow-md",
        className,
      )}
      style={style}
      dir="rtl"
    >
      {title && <p className="mb-1 text-[11px] font-medium text-mute">{title}</p>}
      <div className="flex flex-col gap-1">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[11px] text-mute">
              {row.color && (
                <span className="size-1.5 rounded-full" style={{ background: row.color }} />
              )}
              {row.label}
            </span>
            <span
              className={cn("text-[12px] font-bold tabular", row.muted ? "text-mute" : "text-fg")}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
