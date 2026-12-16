"use client";

import { useState } from "react";
import type { SpecialistPerformance } from "@/lib/api/types";
import { BarChart, ChartLegend } from "@/components/charts";
import { Card, CardHeader, SegmentedTabs, Skeleton } from "@/components/ui";
import { formatNumber } from "@/lib/format/numbers";

/** Specialist comparison bar chart with grouped/stacked switching. */
export function SpecialistPerformanceCard({
  data,
  isLoading = false,
  className,
}: {
  data?: SpecialistPerformance;
  isLoading?: boolean;
  className?: string;
}) {
  const [mode, setMode] = useState<"grouped" | "stacked">("grouped");

  return (
    <Card className={className ?? "flex min-w-0 flex-col overflow-hidden"}>
      <CardHeader
        title="عملکرد متخصصین"
        description="مقایسه تعداد جلسات متخصصین در ماه جاری و ماه گذشته"
        action={
          <SegmentedTabs
            size="sm"
            ariaLabel="نوع نمایش نمودار"
            value={mode}
            onChange={setMode}
            items={[
              { value: "grouped", label: "گروهی" },
              { value: "stacked", label: "انباشته" },
            ]}
          />
        }
      />

      <div className="px-2 pb-1">
        {isLoading || !data ? (
          <div className="px-3 py-5">
            <Skeleton className="h-[248px] w-full" />
          </div>
        ) : (
          <BarChart
            groups={data.names}
            mode={mode}
            height={248}
            series={[
              { ...data.current, color: data.current.color ?? "var(--chart-1)" },
              { ...data.previous, color: data.previous.color ?? "var(--chart-2)" },
            ]}
            valueFormat={(value) => `${formatNumber(value)} جلسه`}
            ariaLabel="عملکرد متخصصین"
          />
        )}
      </div>
      <div className="mt-auto border-t border-line px-5 py-3">
        <ChartLegend
          align="start"
          items={[
            { label: data?.current.label ?? "همین ماه", color: "var(--chart-1)" },
            { label: data?.previous.label ?? "ماه گذشته", color: "var(--chart-2)" },
          ]}
        />
      </div>
    </Card>
  );
}
