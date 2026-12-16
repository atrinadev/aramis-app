"use client";

import Link from "next/link";
import type { Appointment, Assessment, TreatmentPlan } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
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
import { DetailGrid } from "@/features/shared/form-page";
import { AppointmentStatusBadge, PlanStatusBadge } from "@/features/shared/status";
import { formatDate } from "@/lib/format/dates";
import { formatNumber } from "@/lib/format/numbers";
import { patientsApi } from "@/features/patients/api";
import { appointmentsApi } from "@/features/appointments/api";
import { plansApi } from "@/features/treatment-plans/api";
import { assessmentsApi } from "@/features/assessments/api";

/** Medical profile visible to the doctor for one of their patients. */
export function DoctorPatientDetail({ id }: { id: string }) {
  const { session } = useSession();
  const doctorId = session?.specialistId;
  const patient = useQuery(`doctor:patient:${id}`, () => patientsApi.get(id));
  const appointments = useQuery(
    `doctor:patient:${id}:appointments:${doctorId}`,
    () => appointmentsApi.list({ patientId: id, specialistId: doctorId, sort: "date-desc" }),
    { enabled: Boolean(doctorId) },
  );
  const plans = useQuery(
    `doctor:patient:${id}:plans:${doctorId}`,
    () => plansApi.list({ patientId: id, specialistId: doctorId }),
    { enabled: Boolean(doctorId) },
  );
  const assessments = useQuery(
    `doctor:patient:${id}:assessments:${doctorId}`,
    () =>
      patient.data
        ? assessmentsApi.list({ specialistId: doctorId, phone: patient.data.phone })
        : Promise.resolve({ items: [], total: 0 }),
    { enabled: Boolean(doctorId && patient.data) },
  );

  if (patient.error && !patient.data) {
    return (
      <ErrorState
        message="دریافت پرونده مراجع ناموفق بود."
        description={patient.error.message}
        onRetry={patient.refetch}
      />
    );
  }

  if (patient.isLoading && !patient.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!patient.data) return null;
  const data = patient.data;
  const appointmentRows = appointments.data?.items ?? [];
  const planRows = plans.data?.items ?? [];
  const assessmentRows = assessments.data?.items ?? [];
  const hasRelationship =
    appointmentRows.length > 0 || planRows.length > 0 || assessmentRows.length > 0;
  const relationshipLoading =
    (appointments.isLoading && !appointments.data) ||
    (plans.isLoading && !plans.data) ||
    (assessments.isLoading && !assessments.data);

  if (!hasRelationship && relationshipLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!hasRelationship) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-14 text-center">
        <p className="text-[15px] font-bold text-fg">این پرونده در فهرست مراجعان شما نیست</p>
        <p className="text-[13px] leading-6 text-mute">
          برای حفظ حریم خصوصی، پرونده مراجع فقط زمانی نمایش داده می‌شود که با شما جلسه، برنامه درمان
          یا ارزیابی ثبت‌شده داشته باشد.
        </p>
        <Link
          href="/doctor/patients"
          className="text-[13px] font-medium text-brand hover:underline"
        >
          بازگشت به مراجعان من
        </Link>
      </Card>
    );
  }

  const appointmentColumns: Column<Appointment>[] = [
    { id: "date", header: "تاریخ و ساعت", cell: (row) => <DateCell value={row.startsAt} time /> },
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

  const planColumns: Column<TreatmentPlan>[] = [
    {
      id: "title",
      header: "برنامه",
      cell: (row) => (
        <Link
          href={`/doctor/plans/${row.id}`}
          className="font-medium text-fg transition hover:text-brand"
        >
          {row.title}
        </Link>
      ),
    },
    { id: "status", header: "وضعیت", cell: (row) => <PlanStatusBadge status={row.status} /> },
    {
      id: "progress",
      header: "پیشرفت",
      cell: (row) => {
        const value =
          row.sessionsCount > 0 ? Math.round((row.completedSessions / row.sessionsCount) * 100) : 0;
        return (
          <div className="flex min-w-[130px] items-center gap-2">
            <ProgressBar value={value} className="flex-1" />
            <span className="text-[11px] text-mute tabular">{formatNumber(value)}٪</span>
          </div>
        );
      },
    },
    { id: "start", header: "شروع", cell: (row) => <DateCell value={row.startsAt} /> },
  ];

  const assessmentColumns: Column<Assessment>[] = [
    {
      id: "type",
      header: "نوع ارزیابی",
      cell: (row) => <span className="font-medium text-fg">{row.type}</span>,
    },
    { id: "date", header: "تاریخ", cell: (row) => <DateCell value={row.startsAt} time /> },
    {
      id: "status",
      header: "وضعیت",
      cell: (row) => <AppointmentStatusBadge status={row.status} />,
    },
  ];

  return (
    <>
      <PageHeader
        title={`پرونده ${data.name}`}
        description="اطلاعات پایه، جلسات، برنامه‌های درمان و ارزیابی‌های این مراجع با شما"
        breadcrumb={[{ label: "مراجعان من", href: "/doctor/patients" }, { label: data.name }]}
        meta={<Badge tone="brand">{data.gender === "female" ? "زن" : "مرد"}</Badge>}
      />

      <Card className="p-5">
        <DetailGrid
          columns={3}
          items={[
            { label: "نام و نام خانوادگی", value: data.name },
            { label: "شماره تماس", value: <span dir="auto">{data.phone}</span> },
            { label: "تاریخ تولد", value: data.birthDate ? formatDate(data.birthDate) : "—" },
            { label: "شغل", value: data.job || "—" },
            { label: "آدرس", value: data.address || "—" },
            { label: "تاریخ ثبت پرونده", value: formatDate(data.createdAt) },
          ]}
        />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="جلسات با من" description="نوبت‌هایی که برای این مراجع و شما ثبت شده‌اند" />
        <DataTable
          columns={appointmentColumns}
          rows={appointmentRows}
          getRowKey={(row) => row.id}
          isLoading={appointments.isLoading}
          error={appointments.error}
          onRetry={appointments.refetch}
          minWidth="min-w-[680px]"
          maxHeight="max-h-[420px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">جلسه‌ای ثبت نشده است.</p>}
        />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="برنامه‌های درمان" description="برنامه‌های این مراجع با شما" />
        <DataTable
          columns={planColumns}
          rows={planRows}
          getRowKey={(row) => row.id}
          isLoading={plans.isLoading}
          error={plans.error}
          onRetry={plans.refetch}
          minWidth="min-w-[760px]"
          maxHeight="max-h-[420px]"
          empty={
            <p className="py-10 text-center text-[13px] text-mute">برنامه درمانی ثبت نشده است.</p>
          }
        />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="ارزیابی‌ها" description="ارزیابی‌های ثبت‌شده توسط شما برای این مراجع" />
        <DataTable
          columns={assessmentColumns}
          rows={assessmentRows}
          getRowKey={(row) => row.id}
          isLoading={assessments.isLoading}
          error={assessments.error}
          onRetry={assessments.refetch}
          minWidth="min-w-[560px]"
          maxHeight="max-h-[360px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">ارزیابی‌ای ثبت نشده است.</p>}
        />
      </Card>
    </>
  );
}
