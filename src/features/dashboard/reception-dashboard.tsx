"use client";

import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, PageHeader } from "@/components/ui";
import { todayLabel } from "@/lib/format/dates";
import { formatNumber } from "@/lib/format/numbers";
import { appointmentsApi } from "@/features/appointments/api";
import { patientsApi } from "@/features/patients/api";
import { StatCard } from "@/features/shared/stat-card";
import { QuickActionsCard } from "./components/quick-actions-card";
import { TodayAppointmentsCard } from "./components/summary-tables";

/** Focused front-desk dashboard: today's flow and the next sessions. */
export function ReceptionDashboard() {
  const { session } = useSession();
  const today = useQuery("reception:today", () =>
    appointmentsApi.list({ period: "today", sort: "date-asc" }),
  );
  const upcoming = useQuery("reception:upcoming", () =>
    appointmentsApi.list({ period: "upcoming", limit: 100, sort: "date-asc" }),
  );
  const patients = useQuery("reception:patients", () => patientsApi.list({ limit: 1 }));

  const todayRows = today.data?.items ?? [];
  const waiting = todayRows.filter((row) => row.status === "scheduled").length;
  const unpaid = todayRows.filter((row) => row.paymentStatus !== "paid").length;

  return (
    <>
      <PageHeader
        title="داشبورد پذیرش"
        description={`${session ? `سلام ${session.user.name}؛ ` : ""}نوبت‌های امروز و کارهای پذیرش در یک نگاه`}
        meta={<Badge tone="neutral">{todayLabel()}</Badge>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="نوبت‌های امروز"
          value={formatNumber(todayRows.length)}
          hint="ثبت‌شده برای امروز"
          icon="calendar"
          loading={today.isLoading && !today.data}
        />
        <StatCard
          label="در انتظار برگزاری"
          value={formatNumber(waiting)}
          hint="وضعیت «در انتظار»"
          icon="clock"
          tone="info"
          loading={today.isLoading && !today.data}
        />
        <StatCard
          label="نوبت‌های پیشرو"
          value={formatNumber(upcoming.data?.total ?? 0)}
          hint="از امروز به بعد"
          icon="calendarPlus"
          tone="violet"
          loading={upcoming.isLoading && !upcoming.data}
        />
        <StatCard
          label="مراجعان کلینیک"
          value={formatNumber(patients.data?.total ?? 0)}
          hint={
            unpaid > 0
              ? `${formatNumber(unpaid)} نوبت امروز بدون تسویه`
              : "همه نوبت‌های امروز تسویه‌شده"
          }
          icon="users"
          tone="success"
          loading={patients.isLoading && !patients.data}
        />
      </div>

      <QuickActionsCard />

      <TodayAppointmentsCard data={todayRows} isLoading={today.isLoading && !today.data} />
    </>
  );
}
