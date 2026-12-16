"use client";

import { useMemo } from "react";
import type { ReactNode } from "react";
import type { SegmentBlock } from "@/lib/api/types";
import { DonutChart } from "@/components/charts";
import { Card, CardHeader, Skeleton } from "@/components/ui";
import { formatNumber, formatPercent } from "@/lib/format/numbers";
import { cn } from "@/lib/cn";

/**
 * Donut + legend card used for status breakdowns (appointments, payments,
 * returning patients). Hovering a slice updates the donut centre.
 */
export function SegmentCard({
  title,
  description,
  data,
  isLoading = false,
  action,
  centerValue,
  centerLabel,
  valueFormat = formatNumber,
  footer,
  className,
  size = 196,
}: {
  title: string;
  description?: string;
  data?: SegmentBlock;
  isLoading?: boolean;
  action?: ReactNode;
  centerValue?: ReactNode;
  centerLabel?: string;
  valueFormat?: (value: number) => string;
  footer?: ReactNode;
  className?: string;
  size?: number;
}) {
  const total = useMemo(
    () => data?.segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0) ?? 0,
    [data],
  );

  return (
    <Card className={cn("flex min-w-0 flex-col overflow-hidden", className)}>
      <CardHeader title={title} description={description} action={action} />

      {isLoading || !data ? (
        <div className="flex flex-col items-center gap-4 px-5 pt-2 pb-5">
          <Skeleton className="size-[196px] rounded-full" />
          <Skeleton className="h-4 w-40" />
        </div>
      ) : (
        <>
          <div className="px-4 pb-3">
            <DonutChart
              segments={data.segments}
              size={size}
              centerValue={centerValue ?? valueFormat(data.total || total)}
              centerLabel={centerLabel ?? data.centerLabel}
              valueFormat={valueFormat}
              ariaLabel={title}
            />
          </div>

          <ul className="divide-y divide-line border-t border-line px-5">
            {data.segments.map((segment) => (
              <li
                key={segment.id}
                className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-[3px]"
                    style={{ background: segment.color }}
                    aria-hidden
                  />
                  <span className="truncate text-fg2">{segment.label}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-semibold text-fg tabular">
                    {valueFormat(segment.value)}
                  </span>
                  <span className="w-10 text-end text-[11px] text-mute tabular">
                    {formatPercent(total > 0 ? (segment.value / total) * 100 : 0, 0)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {footer && (
        <div className="mt-auto border-t border-line px-5 py-3 text-[11.5px] leading-5 text-mute">
          {footer}
        </div>
      )}
    </Card>
  );
}
