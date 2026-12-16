import { formatNumber } from "@/lib/format/numbers";

export type Point = { x: number; y: number };

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Maps a value from one domain onto a pixel range. */
export function scaleLinear(domainMax: number, rangeMin: number, rangeMax: number) {
  const safeMax = domainMax || 1;
  return (value: number) => rangeMax - (clamp(value, 0, safeMax) / safeMax) * (rangeMax - rangeMin);
}

/** Rounds an axis maximum up to a readable value (1, 2, 2.5, 5 × 10ⁿ). */
export function niceMax(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const power = 10 ** exponent;
  const fraction = value / power;
  const nice =
    fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

/** Even tick values from 0 to max (inclusive), ascending. */
export function buildTicks(max: number, count = 4): number[] {
  const safeMax = max || 1;
  return Array.from({ length: count + 1 }, (_, index) => (safeMax / count) * index);
}

/** Catmull-Rom → cubic Bézier, tuned for calm, readable dashboard curves. */
export function smoothPath(points: Point[], tension = 0.18): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;

  let path = `M${points[0].x},${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const after = points[index + 2] ?? next;

    const control1 = {
      x: current.x + (next.x - previous.x) * tension,
      y: current.y + (next.y - previous.y) * tension,
    };
    const control2 = {
      x: next.x - (after.x - current.x) * tension,
      y: next.y - (after.y - current.y) * tension,
    };

    path += ` C${control1.x},${control1.y} ${control2.x},${control2.y} ${next.x},${next.y}`;
  }
  return path;
}

export function areaPath(points: Point[], baseline: number, tension = 0.18): string {
  if (points.length === 0) return "";
  const last = points[points.length - 1];
  const first = points[0];
  return `${smoothPath(points, tension)} L${last.x},${baseline} L${first.x},${baseline} Z`;
}

/** Point on a circle where 0° is the top and angles increase clockwise. */
export function polarPoint(cx: number, cy: number, radius: number, angleDeg: number): Point {
  const radians = (angleDeg * Math.PI) / 180;
  return { x: cx + radius * Math.sin(radians), y: cy - radius * Math.cos(radians) };
}

/** Annular sector (donut slice) path. */
export function donutSlicePath(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.999) {
    // Full ring: two half arcs so the path renders correctly.
    const top = polarPoint(cx, cy, outerRadius, 0);
    const bottom = polarPoint(cx, cy, outerRadius, 180);
    const innerTop = polarPoint(cx, cy, innerRadius, 0);
    const innerBottom = polarPoint(cx, cy, innerRadius, 180);
    return [
      `M${top.x},${top.y}`,
      `A${outerRadius},${outerRadius} 0 1 1 ${bottom.x},${bottom.y}`,
      `A${outerRadius},${outerRadius} 0 1 1 ${top.x},${top.y}`,
      `L${innerTop.x},${innerTop.y}`,
      `A${innerRadius},${innerRadius} 0 1 0 ${innerBottom.x},${innerBottom.y}`,
      `A${innerRadius},${innerRadius} 0 1 0 ${innerTop.x},${innerTop.y}`,
      "Z",
    ].join(" ");
  }

  const outerStart = polarPoint(cx, cy, outerRadius, startAngle);
  const outerEnd = polarPoint(cx, cy, outerRadius, endAngle);
  const innerEnd = polarPoint(cx, cy, innerRadius, endAngle);
  const innerStart = polarPoint(cx, cy, innerRadius, startAngle);
  const largeArc = sweep > 180 ? 1 : 0;

  return [
    `M${outerStart.x},${outerStart.y}`,
    `A${outerRadius},${outerRadius} 0 ${largeArc} 1 ${outerEnd.x},${outerEnd.y}`,
    `L${innerEnd.x},${innerEnd.y}`,
    `A${innerRadius},${innerRadius} 0 ${largeArc} 0 ${innerStart.x},${innerStart.y}`,
    "Z",
  ].join(" ");
}

/** Formats an axis label with Persian numerals and an optional unit. */
export function axisLabel(value: number, unit?: string): string {
  const body = formatNumber(value);
  return unit ? `${body} ${unit}` : body;
}
