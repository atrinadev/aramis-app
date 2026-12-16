import { useId } from "react";
import { cn } from "@/lib/cn";
import { smoothPath, type Point } from "./geometry";

/** Compact trend line used inside KPI cards. */
export function Sparkline({
  data,
  color = "var(--chart-1)",
  height = 34,
  className,
  area = true,
  ariaLabel = "روند",
}: {
  data: number[];
  color?: string;
  height?: number;
  className?: string;
  area?: boolean;
  ariaLabel?: string;
}) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (data.length < 2) return null;

  const width = 100;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const points: Point[] = data.map((value, index) => ({
    x: (index / (data.length - 1)) * width,
    y: height - 3 - ((value - min) / span) * (height - 8),
  }));

  const path = smoothPath(points);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("h-9 w-full", className)}
      style={{ height }}
      role="img"
      aria-label={ariaLabel}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" style={{ stopColor: color, stopOpacity: 0.28 }} />
          <stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      {area && (
        <path d={`${path} L${width},${height} L0,${height} Z`} fill={`url(#${gradientId})`} />
      )}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
