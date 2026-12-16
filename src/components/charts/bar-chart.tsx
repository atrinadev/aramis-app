"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/numbers";
import { useElementWidth } from "@/lib/hooks/use-element-width";
import { ChartTooltip } from "./chart-tooltip";
import { buildTicks, clamp, niceMax, scaleLinear } from "./geometry";

export interface BarSeries {
  id: string;
  label: string;
  data: number[];
  color: string;
}

export interface BarChartProps {
  groups: string[];
  series: BarSeries[];
  mode?: "grouped" | "stacked";
  height?: number;
  max?: number;
  valueFormat?: (value: number) => string;
  axisFormat?: (value: number) => string;
  ariaLabel?: string;
  className?: string;
}

const MARGIN = { top: 14, right: 12, bottom: 36, left: 44 };

const truncate = (value: string, limit: number) =>
  value.length > limit ? `${value.slice(0, limit)}…` : value;

export function BarChart({
  groups,
  series,
  mode = "grouped",
  height = 260,
  max,
  valueFormat = formatNumber,
  axisFormat = formatNumber,
  ariaLabel = "نمودار ستونی",
  className,
}: BarChartProps) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const totals = useMemo(
    () => groups.map((_, index) => series.reduce((sum, item) => sum + (item.data[index] ?? 0), 0)),
    [groups, series],
  );

  const settledMax =
    max ??
    niceMax(Math.max(...(mode === "stacked" ? totals : series.flatMap((item) => item.data)), 1));
  const ticks = buildTicks(settledMax, 4);
  const plotWidth = Math.max(10, width - MARGIN.left - MARGIN.right);
  const plotHeight = Math.max(10, height - MARGIN.top - MARGIN.bottom);
  const baseline = MARGIN.top + plotHeight;
  const y = scaleLinear(settledMax, baseline, MARGIN.top);

  const slot = plotWidth / Math.max(groups.length, 1);
  const bandWidth = Math.min(46, slot * 0.62);
  const barGap = 2;
  const barWidth =
    mode === "stacked"
      ? bandWidth
      : Math.min(22, Math.max(6, (bandWidth - (series.length - 1) * barGap) / series.length));
  const labelLimit = slot < 54 ? 5 : slot < 80 ? 8 : 12;
  const labelStep = slot < 34 ? 2 : 1;

  const tooltipRows =
    active === null
      ? []
      : series.map((item) => ({
          label: item.label,
          value: valueFormat(item.data[active] ?? 0),
          color: item.color,
        }));

  return (
    <div ref={ref} className={cn("relative w-full select-none", className)} dir="ltr">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        className="overflow-visible"
      >
        {ticks.map((tick, index) => (
          <g key={tick}>
            <line
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={index === 0 ? "var(--chart-guide)" : "var(--chart-grid)"}
              strokeWidth="1"
              strokeDasharray={index === 0 ? undefined : "3 4"}
            />
            <text
              x={MARGIN.left - 8}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize="10.5"
              fill="var(--mute)"
            >
              {axisFormat(tick)}
            </text>
          </g>
        ))}

        {groups.map((group, index) => {
          const slotStart = MARGIN.left + slot * index;
          const center = slotStart + slot / 2;
          const highlighted = active === index;

          return (
            <g key={`${group}-${index}`}>
              <rect
                x={slotStart + 1}
                y={MARGIN.top}
                width={Math.max(0, slot - 2)}
                height={plotHeight}
                rx="6"
                fill={highlighted ? "var(--field)" : "transparent"}
                onPointerEnter={() => setActive(index)}
                onPointerLeave={() => setActive(null)}
              />

              {mode === "grouped" &&
                series.map((item, seriesIndex) => {
                  const value = item.data[index] ?? 0;
                  const barHeight = Math.max(0, baseline - y(value));
                  const groupWidth = series.length * barWidth + (series.length - 1) * barGap;
                  const barX = center - groupWidth / 2 + seriesIndex * (barWidth + barGap);
                  return (
                    <rect
                      key={item.id}
                      x={barX}
                      y={baseline - barHeight}
                      width={barWidth}
                      height={barHeight}
                      rx={Math.min(3, barWidth / 2)}
                      fill={item.color}
                      opacity={active === null || highlighted ? 1 : 0.45}
                      className="transition-opacity duration-150"
                    >
                      <title>{`${group} · ${item.label}: ${valueFormat(value)}`}</title>
                    </rect>
                  );
                })}

              {mode === "stacked" &&
                (() => {
                  let cursor = baseline;
                  return series.map((item) => {
                    const value = item.data[index] ?? 0;
                    const barHeight = Math.max(0, ((value || 0) / settledMax) * plotHeight);
                    cursor -= barHeight;
                    return (
                      <rect
                        key={item.id}
                        x={center - barWidth / 2}
                        y={cursor}
                        width={barWidth}
                        height={barHeight}
                        rx="2"
                        fill={item.color}
                        className="transition-opacity duration-150"
                        opacity={active === null || highlighted ? 1 : 0.45}
                      >
                        <title>{`${group} · ${item.label}: ${valueFormat(value)}`}</title>
                      </rect>
                    );
                  });
                })()}

              {(index % labelStep === 0 || index === groups.length - 1) && (
                <text
                  x={center}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="var(--mute)"
                >
                  {truncate(group, labelLimit)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {active !== null && (
        <ChartTooltip
          title={groups[active]}
          rows={tooltipRows}
          style={{
            left: clamp(MARGIN.left + slot * active + slot / 2, 74, Math.max(74, width - 74)),
            top: Math.max(0, y(totals[active] ?? 0) - 12),
            transform: "translate(-50%, -100%)",
          }}
        />
      )}
    </div>
  );
}
