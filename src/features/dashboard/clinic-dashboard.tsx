"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, ErrorState, PageHeader } from "@/components/ui";
import { todayLabel } from "@/lib/format/dates";
import { formatNumber, formatPercent } from "@/lib/format/numbers";
import { dashboardApi } from "./api";
import { KpiCard } from "./components/kpi-card";
import { TrendCard } from "./components/trend-card";
import { SegmentCard } from "./components/segment-card";
import { SpecialistPerformanceCard } from "./components/specialist-performance-card";
import { QuickActionsCard } from "./components/quick-actions-card";
import { RecentPatientsCard, TodayAppointmentsCard } from "./components/summary-tables";

/** Clinic-wide dashboard for the manager and finance roles. */
export function ClinicDashboard() {
  const { session } = useSession();
  const { data, isLoading, error, refetch } = useQuery("dashboard:summary", () =>
    dashboardApi.summary(),
  );

  if (error && !data) {
    return (
      <ErrorState
        message="دریافت اطلاعات داشبورد ناموفق بود."
        description={error.message}
        onRetry={refetch}
      />
    );
  }

  const loading = isLoading && !data;
  const finance = session?.role === "finance";

  return (
    <>
      <PageHeader
        title={finance ? "داشبورد مالی" : "داشبورد مدیریت"}
        description={`${session ? `سلام ${session.user.name}؛ ` : ""}${
          finance ? "وضعیت مالی کلینیک در یک نگاه" : "گزارش کلینیک شما در یک نگاه"
        }`}
        meta={<Badge tone="neutral">{todayLabel()}</Badge>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, index) => (
              <KpiCard key={index} kpi={PLACEHOLDER_KPI} isLoading />
            ))
          : data?.kpis.map((kpi) => <KpiCard key={kpi.id} kpi={kpi} />)}
      </div>

      <QuickActionsCard />

      <div className="grid gap-4 xl:grid-cols-3">
        <TrendCard
          title="روند نوبت‌ها"
          description="تعداد نوبت‌های ثبت‌شده در ماه‌های سال"
          data={data?.appointmentTrend}
          isLoading={loading}
          className="flex min-w-0 flex-col overflow-hidden xl:col-span-2"
          footer={<span className="text-[11px] text-mute">مجموع نمایش‌داده‌شده در بازه</span>}
        />

        <SegmentCard
          title="وضعیت نوبت‌ها"
          description="سهم وضعیت نوبت‌های امروز"
          data={data?.appointmentStatus}
          isLoading={loading}
          action={<Badge tone="neutral">امروز</Badge>}
          centerValue={
            data ? formatPercent(data.appointmentStatus.segments[0]?.value ?? 0, 0) : undefined
          }
          centerLabel="انجام شده"
          valueFormat={(value) => formatPercent(value, 0)}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <TrendCard
          title="روند درآمد کلینیک"
          description="درآمد ماهانه کلینیک در مقایسه با سال گذشته"
          data={data?.revenueTrend}
          isLoading={loading}
          showArea
          formatValue={formatNumber}
          totalFormat={(value) => `${formatNumber(value)} میلیون تومان`}
          unit="میلیون تومان"
          chartHeight={296}
          className="flex min-w-0 flex-col overflow-hidden xl:col-span-2"
          footer={<span className="text-[11px] text-mute">مقادیر به میلیون تومان</span>}
        />

        <SegmentCard
          title="وضعیت پرداخت‌ها"
          description="سهم وضعیت پرداخت فاکتورها"
          data={data?.paymentStatus}
          isLoading={loading}
          action={<Badge tone="neutral">۳۰ روز اخیر</Badge>}
          centerValue={data ? formatNumber(data.paymentStatus.total) : undefined}
          centerLabel="مجموع"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SpecialistPerformanceCard
          data={data?.specialistPerformance}
          isLoading={loading}
          className="flex min-w-0 flex-col overflow-hidden xl:col-span-2"
        />

        <SegmentCard
          title="نرخ مراجعان جدید"
          description="نسبت مراجعان جدید به بازگشتی"
          data={data?.newPatientRate}
          isLoading={loading}
          action={<Badge tone="neutral">۳۰ روز اخیر</Badge>}
          centerValue={
            data ? formatPercent(data.newPatientRate.segments[0]?.value ?? 0, 0) : undefined
          }
          centerLabel="مراجعان بازگشتی"
          valueFormat={(value) => formatPercent(value, 0)}
          footer="این نرخ نشان می‌دهد کلینیک تا چه اندازه مراجع تازه جذب کرده است."
        />
      </div>

      <div className="flex flex-col gap-4 xl:flex-row">
        <TodayAppointmentsCard data={data?.todayAppointments ?? []} isLoading={loading} />
        <RecentPatientsCard data={data?.recentPatients ?? []} isLoading={loading} />
      </div>
    </>
  );
}

const PLACEHOLDER_KPI = {
  id: "placeholder",
  label: "",
  value: 0,
  format: "number" as const,
  deltaPct: null,
  note: "",
  tone: "brand" as const,
  icon: "users",
  sparkline: [],
};
