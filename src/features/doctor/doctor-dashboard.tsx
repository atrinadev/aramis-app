"use client";

import Link from "next/link";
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
  type Column,
} from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";
import { formatDate, formatTime, isSameDay, todayLabel } from "@/lib/format/dates";
import { formatNumber } from "@/lib/format/numbers";
import { AppointmentStatusBadge } from "@/features/shared/status";
import { StatCard } from "@/features/shared/stat-card";
import { appointmentsApi } from "@/features/appointments/api";
import { patientsApi } from "@/features/patients/api";
import { plansApi } from "@/features/treatment-plans/api";
import { assessmentsApi } from "@/features/assessments/api";

const QUICK_LINKS: { href: string; label: string; hint: string; icon: IconName }[] = [
  {
    href: "/doctor/appointments",
    label: "نوبت‌های من",
    hint: "برنامه جلسات",
    icon: "calendar",
  },
  { href: "/doctor/patients", label: "مراجعان من", hint: "پرونده مراجعان", icon: "users" },
  { href: "/doctor/plans", label: "برنامه‌های درمان", hint: "روند جلسات", icon: "file" },
  { href: "/doctor/assessments", label: "ارزیابی‌ها", hint: "آزمون و مصاحبه", icon: "clipboard" },
];

export function DoctorDashboard() {
  const { session } = useSession();
  const doctorId = session?.specialistId;
  const appointments = useQuery(
    `doctor:appointments:${doctorId}`,
    () => appointmentsApi.list({ specialistId: doctorId, sort: "date-asc" }),
    { enabled: Boolean(doctorId) },
  );
  const patients = useQuery(
    `doctor:patients:count:${doctorId}`,
    () => patientsApi.list({ specialistId: doctorId, limit: 1 }),
    { enabled: Boolean(doctorId) },
  );
  const plans = useQuery(
    `doctor:plans:${doctorId}`,
    () => plansApi.list({ specialistId: doctorId }),
    { enabled: Boolean(doctorId) },
  );
  const assessments = useQuery(
    `doctor:assessments:${doctorId}`,
    () => assessmentsApi.list({ specialistId: doctorId }),
    { enabled: Boolean(doctorId) },
  );

  if (!doctorId) {
    return (
      <Card className="p-8 text-center text-[13px] text-mute">
        پروفایل پزشک برای این حساب تعریف نشده است. با مدیر کلینیک هماهنگ کنید.
      </Card>
    );
  }

  if (appointments.error && !appointments.data) {
    return (
      <ErrorState
        message="دریافت برنامه جلسات ناموفق بود."
        description={appointments.error.message}
        onRetry={appointments.refetch}
      />
    );
  }

  const rows = appointments.data?.items ?? [];
  const todayRows = rows.filter((row) => isSameDay(row.startsAt, new Date()));
  const upcomingRows = rows.filter(
    (row) => row.status === "scheduled" && new Date(row.startsAt) >= new Date(),
  );
  const activePlans = (plans.data?.items ?? []).filter((plan) => plan.status === "active");
  const pendingAssessments = (assessments.data?.items ?? []).filter(
    (item) => item.status === "scheduled",
  );
  const loadingAppointments = appointments.isLoading && !appointments.data;

  const columns: Column<Appointment>[] = [
    {
      id: "patient",
      header: "مراجع",
      cell: (row) => (
        <Link
          href={`/doctor/patients/${row.patientId}`}
          className="font-medium text-fg transition hover:text-brand"
        >
          {row.patientName}
        </Link>
      ),
    },
    {
      id: "time",
      header: "ساعت",
      cell: (row) => <span className="whitespace-nowrap tabular">{formatTime(row.startsAt)}</span>,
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
        title="داشبورد پزشک"
        description={`${session ? `سلام ${session.user.name}؛ ` : ""}برنامه امروز و روند درمان مراجعان شما`}
        meta={<Badge tone="neutral">{todayLabel()}</Badge>}
        actions={
          <Button href="/doctor/appointments" variant="outline" icon="calendar">
            همه نوبت‌های من
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="جلسات امروز"
          value={formatNumber(todayRows.length)}
          hint="در برنامه امروز"
          icon="calendar"
          loading={loadingAppointments}
        />
        <StatCard
          label="جلسات پیشرو"
          value={formatNumber(upcomingRows.length)}
          hint="در انتظار برگزاری"
          icon="clock"
          tone="info"
          loading={loadingAppointments}
        />
        <StatCard
          label="مراجعان من"
          value={formatNumber(patients.data?.total ?? 0)}
          hint="مراجعان دارای جلسه با شما"
          icon="users"
          tone="success"
          loading={patients.isLoading && !patients.data}
        />
        <StatCard
          label="برنامه‌های فعال"
          value={formatNumber(activePlans.length)}
          hint={
            pendingAssessments.length > 0
              ? `${formatNumber(pendingAssessments.length)} ارزیابی در انتظار`
              : "برنامه‌های در جریان"
          }
          icon="file"
          tone="violet"
          loading={plans.isLoading && !plans.data}
        />
      </div>

      <Card className="min-w-0">
        <CardHeader dense title="دسترسی سریع" description="بخش‌های پنل پزشک" icon="sparkles" />
        <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="group flex items-center gap-3 rounded-lg border border-line bg-field/40 p-3 transition hover:border-brand/35 hover:bg-brand-soft/50"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Icon name={link.icon} size={18} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13px] font-semibold text-fg">{link.label}</span>
                <span className="truncate text-[11px] text-mute">{link.hint}</span>
              </span>
              <Icon
                name="left"
                size={15}
                className="ms-auto shrink-0 text-soft transition group-hover:text-brand"
              />
            </Link>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="جلسات امروز"
          description="نوبت‌های امروز شما به ترتیب ساعت"
          action={
            <Badge tone={todayRows.length > 0 ? "brand" : "neutral"}>
              {formatNumber(todayRows.length)} جلسه
            </Badge>
          }
        />
        <DataTable
          columns={columns}
          rows={todayRows}
          getRowKey={(row) => row.id}
          isLoading={loadingAppointments}
          minWidth="min-w-[720px]"
          maxHeight="max-h-[360px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">امروز جلسه‌ای ندارید.</p>}
        />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="جلسات پیشرو"
          description="نوبت‌های آینده شما"
          action={
            <Button href="/doctor/appointments" variant="link" size="sm" iconEnd="left">
              مشاهده همه
            </Button>
          }
        />
        <DataTable
          columns={[
            ...columns,
            {
              id: "date",
              header: "تاریخ",
              cell: (row) => <span className="whitespace-nowrap">{formatDate(row.startsAt)}</span>,
            },
          ]}
          rows={upcomingRows.slice(0, 6)}
          getRowKey={(row) => row.id}
          isLoading={loadingAppointments}
          minWidth="min-w-[820px]"
          maxHeight="max-h-[360px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">جلسه‌ای در پیش ندارید.</p>}
        />
      </Card>
    </>
  );
}
