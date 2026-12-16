"use client";

import type { Appointment } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  PageHeader,
  ProgressBar,
  Skeleton,
  type Column,
} from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import {
  AppointmentStatusBadge,
  InvoiceStatusBadge,
  PlanStatusBadge,
} from "@/features/shared/status";
import { formatDate, formatTime } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { StatCard } from "@/features/shared/stat-card";
import { appointmentsApi } from "@/features/appointments/api";
import { plansApi } from "@/features/treatment-plans/api";
import { financeApi } from "@/features/finance/api";
import { patientsApi } from "@/features/patients/api";

/** The patient's private home: next visit, plan progress and balance. */
export function PatientDashboard() {
  const { session } = useSession();
  const patientId = session?.patientId;
  const patient = useQuery(
    `portal:patient:${patientId}`,
    () => patientsApi.get(patientId as string),
    {
      enabled: Boolean(patientId),
    },
  );
  const appointments = useQuery(
    `portal:appointments:${patientId}`,
    () => appointmentsApi.list({ patientId, sort: "date-asc" }),
    { enabled: Boolean(patientId) },
  );
  const plans = useQuery(`portal:plans:${patientId}`, () => plansApi.list({ patientId }), {
    enabled: Boolean(patientId),
  });
  const invoices = useQuery(
    `portal:invoices:${patientId}`,
    () => financeApi.invoices({ patientId }),
    { enabled: Boolean(patientId) },
  );

  if (!patientId) {
    return (
      <Card className="p-8 text-center text-[13px] text-mute">
        پرونده مراجع برای این حساب تعریف نشده است. با پذیرش کلینیک هماهنگ کنید.
      </Card>
    );
  }

  if (patient.error && !patient.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات پرونده ناموفق بود."
        description={patient.error.message}
        onRetry={patient.refetch}
      />
    );
  }

  if (patient.isLoading && !patient.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const data = patient.data;
  if (!data) return null;

  const appointmentRows = appointments.data?.items ?? [];
  const now = new Date();
  const next = appointmentRows.find(
    (row) => row.status === "scheduled" && new Date(row.startsAt) >= now,
  );
  const activePlans = (plans.data?.items ?? []).filter((plan) => plan.status === "active");
  const invoiceRows = invoices.data?.items ?? [];
  const outstanding = invoiceRows.reduce(
    (sum, invoice) => sum + Math.max(0, invoice.total - invoice.paid),
    0,
  );
  const upcomingCount = appointmentRows.filter(
    (row) => row.status === "scheduled" && new Date(row.startsAt) >= now,
  ).length;

  const columns: Column<Appointment>[] = [
    { id: "date", header: "تاریخ و ساعت", cell: (row) => <DateCell value={row.startsAt} time /> },
    {
      id: "specialist",
      header: "پزشک",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
    },
    {
      id: "service",
      header: "خدمت",
      cell: (row) => <span className="text-fg2">{row.serviceTitle}</span>,
    },
    {
      id: "room",
      header: "اتاق",
      cell: (row) => <span className="text-fg2">{row.roomName ?? "—"}</span>,
    },
    {
      id: "status",
      header: "وضعیت",
      cell: (row) => <AppointmentStatusBadge status={row.status} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="خانه من"
        description={`سلام ${data.name}؛ نوبت بعدی، روند درمان و صورتحساب‌های شما در یک نگاه`}
        meta={<Badge tone="neutral">{formatNumber(upcomingCount)} نوبت پیشرو</Badge>}
        actions={
          <Button href="/portal/appointments" variant="outline" icon="calendar">
            نوبت‌های من
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="نوبت بعدی"
          value={next ? formatDate(next.startsAt) : "—"}
          hint={
            next ? `${formatTime(next.startsAt)} · ${next.specialistName}` : "نوبتی در پیش نیست"
          }
          icon="calendar"
          loading={appointments.isLoading && !appointments.data}
        />
        <StatCard
          label="نوبت‌های پیشرو"
          value={formatNumber(upcomingCount)}
          hint="از امروز به بعد"
          icon="clock"
          tone="info"
          loading={appointments.isLoading && !appointments.data}
        />
        <StatCard
          label="برنامه‌های فعال"
          value={formatNumber(activePlans.length)}
          hint="در حال پیگیری"
          icon="file"
          tone="violet"
          loading={plans.isLoading && !plans.data}
        />
        <StatCard
          label="مانده صورتحساب"
          value={formatMoney(outstanding, { unit: false })}
          hint="تومان"
          icon="wallet"
          tone={outstanding > 0 ? "warning" : "success"}
          loading={invoices.isLoading && !invoices.data}
        />
      </div>

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] text-mute">نوبت بعدی شما</span>
            {next ? (
              <span className="text-[18px] font-bold text-fg">
                {formatDate(next.startsAt)} · {formatTime(next.startsAt)}
              </span>
            ) : (
              <span className="text-[15px] font-semibold text-fg">نوبت آینده‌ای ثبت نشده است</span>
            )}
          </div>
          {next && <AppointmentStatusBadge status={next.status} />}
        </div>
        {next && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-fg2">
            <span className="inline-flex items-center gap-1.5">
              <span className="text-mute">پزشک:</span>
              {next.specialistName}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-mute">خدمت:</span>
              {next.serviceTitle}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-mute">اتاق:</span>
              {next.roomName ?? "—"}
            </span>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button href="/portal/appointments" size="sm" variant="outline" icon="calendar">
            مشاهده همه نوبت‌ها
          </Button>
          <Button href="/portal/plans" size="sm" variant="ghost" icon="file">
            برنامه درمان من
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="روند برنامه درمان"
            description="پیشرفت برنامه‌های فعال شما"
            action={
              <Button href="/portal/plans" variant="link" size="sm" iconEnd="left">
                جزئیات
              </Button>
            }
          />
          <div className="flex flex-col gap-4 px-5 pb-5">
            {activePlans.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-mute">برنامه درمان فعالی ندارید.</p>
            ) : (
              activePlans.slice(0, 3).map((plan) => {
                const progress =
                  plan.sessionsCount > 0
                    ? Math.round((plan.completedSessions / plan.sessionsCount) * 100)
                    : 0;
                return (
                  <div key={plan.id} className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-fg">{plan.title}</span>
                      <PlanStatusBadge status={plan.status} />
                    </div>
                    <div className="flex items-center gap-2">
                      <ProgressBar value={progress} className="flex-1" />
                      <span className="whitespace-nowrap text-[11px] text-mute tabular">
                        {formatNumber(plan.completedSessions)} از {formatNumber(plan.sessionsCount)}
                      </span>
                    </div>
                    <span className="text-[11px] text-soft">{plan.specialistName}</span>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="صورتحساب‌ها"
            description="خلاصه پرداخت‌ها و مانده حساب"
            action={
              <Button href="/portal/invoices" variant="link" size="sm" iconEnd="left">
                مشاهده همه
              </Button>
            }
          />
          <div className="flex flex-col gap-4 px-5 pb-5">
            <div className="flex items-center justify-between rounded-lg border border-line bg-field/50 px-4 py-3">
              <div className="flex flex-col gap-0.5">
                <span className="text-[11.5px] text-mute">مانده قابل پرداخت</span>
                <span className="text-[18px] font-bold text-fg tabular">
                  {formatMoney(outstanding)}
                </span>
              </div>
              <span className="text-[11.5px] text-mute">
                {formatNumber(invoiceRows.length)} فاکتور
              </span>
            </div>
            {invoiceRows.slice(0, 3).map((invoice) => (
              <div
                key={invoice.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-col">
                  <span className="text-[12.5px] font-medium text-fg tabular">
                    فاکتور {invoice.number}
                  </span>
                  <span className="text-[11px] text-mute">{formatDate(invoice.issuedAt)}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[12px] text-fg2 tabular">{formatMoney(invoice.total)}</span>
                  <InvoiceStatusBadge status={invoice.status} />
                </div>
              </div>
            ))}
            {invoiceRows.length === 0 && (
              <p className="py-6 text-center text-[13px] text-mute">
                فاکتوری برای شما صادر نشده است.
              </p>
            )}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="نوبت‌های اخیر"
          description="آخرین جلسات ثبت‌شده برای شما"
          action={
            <Button href="/portal/appointments" variant="link" size="sm" iconEnd="left">
              همه نوبت‌ها
            </Button>
          }
        />
        <DataTable
          columns={columns}
          rows={[...appointmentRows].reverse().slice(0, 6)}
          getRowKey={(row) => row.id}
          isLoading={appointments.isLoading && !appointments.data}
          minWidth="min-w-[760px]"
          maxHeight="max-h-[360px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">نوبتی ثبت نشده است.</p>}
        />
      </Card>
    </>
  );
}
