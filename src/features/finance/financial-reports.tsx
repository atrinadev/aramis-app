"use client";

import type { FinancialReport } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  PageHeader,
  Skeleton,
  type Column,
} from "@/components/ui";
import { MiniKpi } from "@/features/dashboard/components/kpi-card";
import { TrendCard } from "@/features/dashboard/components/trend-card";
import { MoneyCell } from "@/features/shared/cells";
import { formatNumber, formatPercent } from "@/lib/format/numbers";
import { financeApi } from "./api";

type SpecialistRevenue = FinancialReport["bySpecialist"][number];

/** Clinic-level financial reporting: KPIs, monthly revenue and specialist split. */
export function FinancialReports() {
  const { data, isLoading, error, refetch } = useQuery("finance:report", () => financeApi.report());

  if (error && !data) {
    return (
      <ErrorState
        message="دریافت گزارش مالی ناموفق بود."
        description={error.message}
        onRetry={refetch}
      />
    );
  }

  const columns: Column<SpecialistRevenue>[] = [
    {
      id: "name",
      header: "متخصص",
      cell: (row) => <span className="font-medium text-fg">{row.name}</span>,
    },
    {
      id: "sessions",
      header: "تعداد جلسات",
      cell: (row) => <span className="tabular">{formatNumber(row.sessions)}</span>,
    },
    {
      id: "revenue",
      header: "درآمد",
      align: "end",
      cell: (row) => <MoneyCell value={row.revenue} unit />,
    },
    {
      id: "share",
      header: "سهم کلینیک",
      align: "end",
      cell: (row) => <MoneyCell value={row.clinicShare} unit tone="positive" />,
    },
    {
      id: "pct",
      header: "درصد سهم",
      align: "end",
      cell: (row) => (
        <span className="tabular">
          {formatPercent(row.revenue > 0 ? (row.clinicShare / row.revenue) * 100 : 0, 1)}
        </span>
      ),
    },
  ];

  const loading = isLoading && !data;

  return (
    <>
      <PageHeader
        title="گزارشات مالی"
        description="خلاصه وضعیت مالی کلینیک؛ درآمد، هزینه، سود و مطالبات."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-[92px] w-full" />
            ))
          : (data?.kpis ?? []).map((kpi) => <MiniKpi key={kpi.id} kpi={kpi} />)}
      </div>

      <TrendCard
        title="روند درآمد ماهانه"
        description="درآمد ثبت‌شده در مقایسه با سال گذشته"
        data={data?.monthlyRevenue}
        isLoading={loading}
        showArea
        unit="میلیون تومان"
        formatValue={formatNumber}
        totalFormat={(value) => `${formatNumber(value)} میلیون تومان`}
        deltaPct={data?.kpis[0]?.deltaPct}
        footer={
          <span className="text-[11px] text-mute">مقادیر به میلیون تومان نمایش داده می‌شوند</span>
        }
      />

      <Card className="overflow-hidden">
        <CardHeader
          title="درآمد به تفکیک متخصص"
          description="جلسات، درآمد و سهم کلینیک در بازه گزارش"
        />
        <DataTable
          columns={columns}
          rows={data?.bySpecialist ?? []}
          getRowKey={(row) => row.specialistId}
          isLoading={loading}
          minWidth="min-w-[720px]"
          empty={
            <p className="py-10 text-center text-[13px] text-mute">
              داده‌ای برای این گزارش موجود نیست.
            </p>
          }
        />
      </Card>
    </>
  );
}
