"use client";

import type { Kpi } from "@/lib/api/types";
import { formatNumber } from "@/lib/format/numbers";
import { ArrowTrend } from "./arrow-trend";
import { Sparkline } from "@/components/charts";
import { Card, Skeleton } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { cn } from "@/lib/cn";
import { formatKpiUnit, formatKpiValue } from "../format";

const TONES = {
  brand: { box: "bg-brand-soft text-brand", stroke: "var(--chart-1)" },
  success: { box: "bg-ok-soft text-ok", stroke: "var(--chart-2)" },
  warning: { box: "bg-warn-soft text-warn", stroke: "var(--chart-3)" },
  violet: { box: "bg-[var(--tint)] text-[var(--chart-4)]", stroke: "var(--chart-4)" },
  danger: { box: "bg-bad-soft text-bad", stroke: "var(--bad)" },
} as const;

export function KpiCard({ kpi, isLoading = false }: { kpi: Kpi; isLoading?: boolean }) {
  const tone = TONES[kpi.tone] ?? TONES.brand;

  if (isLoading) {
    return (
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-20" />
          </div>
          <Skeleton className="size-9 rounded-lg" />
        </div>
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-8 w-full" />
      </Card>
    );
  }

  return (
    <Card className="group flex flex-col gap-3 p-4 transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[12px] text-mute">{kpi.label}</p>
          <p className="mt-1 flex items-baseline gap-1 text-[24px] font-bold leading-7 text-fg tabular">
            {formatKpiValue(kpi)}
            {formatKpiUnit(kpi) && (
              <span className="text-[12px] font-medium text-mute">{formatKpiUnit(kpi)}</span>
            )}
          </p>
        </div>
        <span
          className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tone.box)}
        >
          <Icon name={kpi.icon as IconName} size={18} />
        </span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <ArrowTrend value={kpi.deltaPct} />
        <span className="truncate text-[11px] text-mute">{kpi.note}</span>
      </div>

      {kpi.sparkline.length > 1 && (
        <Sparkline
          data={kpi.sparkline}
          color={tone.stroke}
          height={30}
          className="opacity-80"
          ariaLabel={`روند ${kpi.label}`}
        />
      )}
    </Card>
  );
}

/** Compact KPI tile used inside detail panels (no sparkline). */
export function MiniKpi({ kpi }: { kpi: Kpi }) {
  const tone = TONES[kpi.tone] ?? TONES.brand;
  return (
    <Card className="flex items-start gap-3 p-4">
      <span
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", tone.box)}
      >
        <Icon name={kpi.icon as IconName} size={18} />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="truncate text-[12px] text-mute">{kpi.label}</p>
        <p className="text-[20px] font-bold leading-7 text-fg tabular">
          {formatKpiValue(kpi)}
          {formatKpiUnit(kpi) && (
            <span className="ms-1 text-[11px] font-medium text-mute">{formatKpiUnit(kpi)}</span>
          )}
        </p>
        <p className="truncate text-[11px] text-brand">{kpi.note}</p>
      </div>
    </Card>
  );
}

/** Plain-number variant for lists that only need a total. */
export function KpiValue({ value }: { value: number }) {
  return <span className="tabular">{formatNumber(value)}</span>;
}
