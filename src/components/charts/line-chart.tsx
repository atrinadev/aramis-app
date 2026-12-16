"use client";

import { useId, useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/numbers";
import { useElementWidth } from "@/lib/hooks/use-element-width";
import { ChartTooltip } from "./chart-tooltip";
import {
  areaPath,
  buildTicks,
  clamp,
  niceMax,
  scaleLinear,
  smoothPath,
  type Point,
} from "./geometry";

export interface LineSeries {
  id: string;
  label: string;
  data: number[];
  color: string;
  area?: boolean;
  dashed?: boolean;
}

export interface LineChartProps {
  series: LineSeries[];
  labels: string[];
  height?: number;
  max?: number;
  yTickCount?: number;
  valueFormat?: (value: number) => string;
  axisFormat?: (value: number) => string;
  interactive?: boolean;
  ariaLabel?: string;
  className?: string;
}

const MARGIN = { top: 14, right: 14, bottom: 26, left: 46 };

/**
 * In-house multi-series line chart (SVG, no dependencies).
 * Features: smoothing, gradient areas, grid, pointer + keyboard inspection.
 */
export function LineChart({
  series,
  labels,
  height = 240,
  max,
  yTickCount = 4,
  valueFormat = formatNumber,
  axisFormat = formatNumber,
  interactive = true,
  ariaLabel = "نمودار خطی",
  className,
}: LineChartProps) {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  const gradientPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [active, setActive] = useState<number | null>(null);

  const count = labels.length;
  const settledMax = max ?? niceMax(Math.max(...series.flatMap((item) => item.data), 1));
  const ticks = buildTicks(settledMax, yTickCount);
  const plotWidth = Math.max(10, width - MARGIN.left - MARGIN.right);
  const plotHeight = Math.max(10, height - MARGIN.top - MARGIN.bottom);
  const y = scaleLinear(settledMax, MARGIN.top + plotHeight, MARGIN.top);
  const x = (index: number) =>
    MARGIN.left + (count <= 1 ? plotWidth / 2 : (plotWidth / (count - 1)) * index);

  const labelStep = useMemo(() => {
    if (width < 380) return Math.ceil(count / 4);
    if (width < 560) return Math.ceil(count / 6);
    return 1;
  }, [count, width]);

  const updateActive = (clientX: number, element: SVGSVGElement) => {
    const rect = element.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * width;
    const ratio = clamp((px - MARGIN.left) / plotWidth, 0, 1);
    setActive(Math.round(ratio * (count - 1)));
  };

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
        tabIndex={interactive ? 0 : -1}
        className="overflow-visible rounded-lg"
        onPointerMove={
          interactive ? (event) => updateActive(event.clientX, event.currentTarget) : undefined
        }
        onPointerLeave={interactive ? () => setActive(null) : undefined}
        onBlur={interactive ? () => setActive(null) : undefined}
        onKeyDown={
          interactive
            ? (event) => {
                if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                  event.preventDefault();
                  setActive((current) => {
                    const base = current ?? (event.key === "ArrowRight" ? -1 : count);
                    return clamp(base + (event.key === "ArrowRight" ? 1 : -1), 0, count - 1);
                  });
                }
              }
            : undefined
        }
      >
        <defs>
          {series.map((item) => (
            <linearGradient
              key={item.id}
              id={`${gradientPrefix}-${item.id}`}
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop offset="0%" style={{ stopColor: item.color, stopOpacity: 0.22 }} />
              <stop offset="100%" style={{ stopColor: item.color, stopOpacity: 0 }} />
            </linearGradient>
          ))}
        </defs>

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

        {active !== null && (
          <line
            x1={x(active)}
            x2={x(active)}
            y1={MARGIN.top}
            y2={MARGIN.top + plotHeight}
            stroke="var(--chart-guide)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {labels.map((label, index) =>
          index % labelStep === 0 || index === count - 1 ? (
            <text
              key={`${label}-${index}`}
              x={x(index)}
              y={height - 8}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--mute)"
            >
              {label}
            </text>
          ) : null,
        )}

        {series.map((item) => {
          const points: Point[] = item.data
            .slice(0, count)
            .map((value, index) => ({ x: x(index), y: y(value) }));
          const path = smoothPath(points);
          return (
            <g key={item.id} className="animate-chart">
              {item.area && (
                <path
                  d={areaPath(points, MARGIN.top + plotHeight)}
                  fill={`url(#${gradientPrefix}-${item.id})`}
                  stroke="none"
                />
              )}
              <path
                d={path}
                fill="none"
                stroke={item.color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={item.dashed ? "5 5" : undefined}
              />
              {points.map((point, index) => {
                const highlighted = active === index;
                return (
                  <circle
                    key={index}
                    cx={point.x}
                    cy={point.y}
                    r={highlighted ? 4.5 : 2.5}
                    fill="var(--card)"
                    stroke={item.color}
                    strokeWidth={highlighted ? 2.5 : 1.5}
                    opacity={active === null || highlighted ? 1 : 0.4}
                  />
                );
              })}
            </g>
          );
        })}
      </svg>

      {interactive && active !== null && (
        <ChartTooltip
          title={labels[active]}
          rows={tooltipRows}
          style={{
            left: clamp(x(active), 74, Math.max(74, width - 74)),
            top: Math.max(0, Math.min(...series.map((item) => y(item.data[active] ?? 0))) - 10),
            transform: "translate(-50%, -100%)",
          }}
        />
      )}
    </div>
  );
}
