"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/numbers";
import { donutSlicePath } from "./geometry";

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  color: string;
}

export interface DonutChartProps {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  gapDeg?: number;
  valueFormat?: (value: number) => string;
  children?: ReactNode;
  centerValue?: ReactNode;
  centerLabel?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * In-house donut chart with animated reveal, hover isolation and a live center
 * readout. Built from annular-sector paths so gaps and hover stay crisp.
 */
export function DonutChart({
  segments,
  size = 216,
  thickness = 26,
  gapDeg = 2.5,
  valueFormat = formatNumber,
  children,
  centerValue,
  centerLabel,
  ariaLabel = "نمودار حلقوی",
  className,
}: DonutChartProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  const active = segments.find((segment) => segment.id === activeId) ?? null;
  const cx = size / 2;
  const cy = size / 2;
  const outer = size / 2 - 2;
  const inner = outer - thickness;

  let cursor = 0;

  return (
    <div className={cn("relative mx-auto", className)} style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={ariaLabel}
      >
        <circle
          cx={cx}
          cy={cy}
          r={(outer + inner) / 2}
          fill="none"
          stroke="var(--field)"
          strokeWidth={thickness}
        />

        {segments.map((segment) => {
          const share = total > 0 ? Math.max(0, segment.value) / total : 0;
          const sweep = share * 360;
          const safeGap = sweep > gapDeg * 2 ? gapDeg / 2 : 0;
          const start = cursor + safeGap;
          const end = cursor + sweep - safeGap;
          cursor += sweep;

          if (sweep <= 0) return null;

          const dimmed = activeId !== null && activeId !== segment.id;
          return (
            <path
              key={segment.id}
              d={donutSlicePath(cx, cy, outer, inner, start, end)}
              fill={segment.color}
              opacity={dimmed ? 0.35 : 1}
              className="animate-chart cursor-pointer transition-opacity duration-200"
              onPointerEnter={() => setActiveId(segment.id)}
              onPointerLeave={() => setActiveId(null)}
            >
              <title>{`${segment.label}: ${valueFormat(segment.value)}`}</title>
            </path>
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-6 text-center">
        {children ?? (
          <>
            <span className="text-[26px] font-bold leading-8 text-fg tabular">
              {active ? valueFormat(active.value) : centerValue}
            </span>
            <span className="text-[12px] font-medium text-mute">
              {active ? active.label : centerLabel}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
