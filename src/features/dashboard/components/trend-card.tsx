"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { ChartSeries } from "@/lib/api/types";
import { LineChart, ChartLegend, type LineSeries } from "@/components/charts";
import { CardHeader, Card, SegmentedTabs, Skeleton } from "@/components/ui";
import { formatNumber } from "@/lib/format/numbers";
import { ArrowTrend } from "./arrow-trend";

const QUARTER_LABELS = ["بهار", "تابستان", "پاییز", "زمستان"];

const groupByQuarter = (values: number[]) =>
  [0, 1, 2, 3].map((q) => values.slice(q * 3, q * 3 + 3).reduce((sum, value) => sum + value, 0));

export interface TrendSeries {
  labels: string[];
  current: ChartSeries;
  previous: ChartSeries;
}

/** Line chart card with a working year/quarter switch and live totals. */
export function TrendCard({
  title,
  description,
  data,
  formatValue = formatNumber,
  totalFormat,
  axisFormat = formatNumber,
  unit,
  deltaPct,
  isLoading = false,
  showArea = false,
  action,
  footer,
  chartHeight = 236,
  className,
}: {
  title: string;
  description?: string;
  data?: TrendSeries;
  formatValue?: (value: number) => string;
  totalFormat?: (value: number) => string;
  axisFormat?: (value: number) => string;
  unit?: string;
  deltaPct?: number | null;
  isLoading?: boolean;
  showArea?: boolean;
  action?: ReactNode;
  footer?: ReactNode;
  chartHeight?: number;
  className?: string;
}) {
  const [period, setPeriod] = useState<"year" | "quarter">("year");

  const view = useMemo(() => {
    if (!data) return null;
    const formatTotals = totalFormat ?? formatValue;
    if (period === "year") {
      return {
        labels: data.labels,
        series: [
          { ...data.current, color: data.current.color ?? "var(--chart-1)", area: showArea },
          { ...data.previous, color: data.previous.color ?? "var(--chart-2)", dashed: true },
        ] satisfies LineSeries[],
        totals: [
          formatTotals(data.current.data.reduce((a, b) => a + b, 0)),
          formatTotals(data.previous.data.reduce((a, b) => a + b, 0)),
        ],
      };
    }
    const current = groupByQuarter(data.current.data);
    const previous = groupByQuarter(data.previous.data);
    return {
      labels: QUARTER_LABELS,
      series: [
        {
          ...data.current,
          color: data.current.color ?? "var(--chart-1)",
          data: current,
          area: showArea,
        },
        {
          ...data.previous,
          color: data.previous.color ?? "var(--chart-2)",
          data: previous,
          dashed: true,
        },
      ] satisfies LineSeries[],
      totals: [
        formatTotals(current.reduce((a, b) => a + b, 0)),
        formatTotals(previous.reduce((a, b) => a + b, 0)),
      ],
    };
  }, [data, period, showArea, totalFormat, formatValue]);

  return (
    <Card className={className ?? "flex min-w-0 flex-col overflow-hidden"}>
      <CardHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {title}
            {deltaPct !== undefined && deltaPct !== null && <ArrowTrend value={deltaPct} />}
          </span>
        }
        description={description}
        action={
          action ?? (
            <SegmentedTabs
              size="sm"
              ariaLabel="بازه زمانی"
              value={period}
              onChange={setPeriod}
              items={[
                { value: "year", label: "سالانه" },
                { value: "quarter", label: "فصلی" },
              ]}
            />
          )
        }
      />

      <div className="min-w-0 flex-1 px-2 pb-1">
        {isLoading || !view ? (
          <div className="flex flex-col gap-3 px-2 py-4">
            <Skeleton className="h-[210px] w-full" />
            <Skeleton className="mx-auto h-4 w-48" />
          </div>
        ) : (
          <LineChart
            series={view.series}
            labels={view.labels}
            height={chartHeight}
            axisFormat={axisFormat}
            valueFormat={(value) => (unit ? `${formatValue(value)} ${unit}` : formatValue(value))}
            ariaLabel={title}
          />
        )}
      </div>

      {!isLoading && view && (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-5 py-3">
          <ChartLegend
            align="start"
            items={[
              {
                label: view.series[0].label,
                color: view.series[0].color ?? "var(--chart-1)",
                value: view.totals[0],
              },
              {
                label: view.series[1].label,
                color: view.series[1].color ?? "var(--chart-2)",
                dashed: true,
                value: view.totals[1],
              },
            ]}
          />
          {footer}
        </div>
      )}
    </Card>
  );
}
