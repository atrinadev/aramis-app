"use client";

import Link from "next/link";
import type { Appointment } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import {
  Button,
  Card,
  CardHeader,
  DataTable,
  PageHeader,
  ProgressBar,
  Skeleton,
  type Column,
} from "@/components/ui";
import { DateCell, PersonCell } from "@/features/shared/cells";
import { DetailGrid } from "@/features/shared/form-page";
import { AppointmentStatusBadge, PlanStatusBadge } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { plansApi } from "@/features/treatment-plans/api";
import { appointmentsApi } from "@/features/appointments/api";

/** Read-only treatment plan for the doctor who owns it. */
export function DoctorPlanDetail({ id }: { id: string }) {
  const { session } = useSession();
  const doctorId = session?.specialistId;
  const plan = useQuery(`doctor:plan:${id}`, () => plansApi.get(id));
  const appointments = useQuery(`doctor:plan:${id}:appointments`, () =>
    appointmentsApi.list({ planId: id, sort: "date-asc" }),
  );

  if (plan.isLoading && !plan.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!plan.data) {
    return (
      <Card className="p-10 text-center">
        <p className="text-sm font-semibold text-fg">برنامه درمان پیدا نشد</p>
        <Button href="/doctor/plans" variant="outline" className="mt-4">
          بازگشت به برنامه‌های من
        </Button>
      </Card>
    );
  }

  if (doctorId && plan.data.specialistId !== doctorId) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-14 text-center">
        <p className="text-[15px] font-bold text-fg">این برنامه در فهرست شما نیست</p>
        <p className="text-[13px] leading-6 text-mute">
          برنامه‌های درمان فقط برای درمانگر مسئول آن قابل مشاهده است.
        </p>
        <Link href="/doctor/plans" className="text-[13px] font-medium text-brand hover:underline">
          بازگشت به برنامه‌های من
        </Link>
      </Card>
    );
  }

  const data = plan.data;
  const progress =
    data.sessionsCount > 0 ? Math.round((data.completedSessions / data.sessionsCount) * 100) : 0;

  const columns: Column<Appointment>[] = [
    { id: "date", header: "تاریخ و ساعت", cell: (row) => <DateCell value={row.startsAt} time /> },
    {
      id: "patient",
      header: "مراجع",
      cell: (row) => <PersonCell name={row.patientName} avatar={false} />,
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
        title={data.title}
        description="جزئیات و روند جلسات این برنامه درمان"
        breadcrumb={[{ label: "برنامه‌های درمان من", href: "/doctor/plans" }, { label: data.title }]}
        meta={<PlanStatusBadge status={data.status} />}
        actions={
          <Button href="/doctor/plans" variant="outline" icon="right">
            بازگشت
          </Button>
        }
      />

      <Card className="p-5">
        <DetailGrid
          items={[
            {
              label: "مراجع",
              value: (
                <Link
                  href={`/doctor/patients/${data.patientId}`}
                  className="font-medium text-brand hover:underline"
                >
                  {data.patientName}
                </Link>
              ),
            },
            { label: "درمانگر", value: data.specialistName },
            {
              label: "تعداد جلسات",
              value: `${formatNumber(data.completedSessions)} از ${formatNumber(data.sessionsCount)}`,
            },
            { label: "تاریخ شروع", value: <DateCell value={data.startsAt} /> },
          ]}
        />
        <div className="mt-5 flex flex-col gap-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-mute">پیشرفت برنامه</span>
            <span className="font-semibold text-fg tabular">{formatNumber(progress)}٪</span>
          </div>
          <ProgressBar value={progress} tone={data.status === "completed" ? "success" : "brand"} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="جلسات برنامه"
          description={
            appointments.data
              ? `${formatNumber(appointments.data.total)} جلسه متصل به این برنامه`
              : undefined
          }
        />
        <DataTable
          columns={columns}
          rows={appointments.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={appointments.isLoading}
          error={appointments.error}
          onRetry={appointments.refetch}
          minWidth="min-w-[680px]"
          maxHeight="max-h-[480px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">جلسه‌ای ثبت نشده است.</p>}
        />
      </Card>

      <Card>
        <CardHeader title="یادداشت‌های درمانگر" />
        <p className="px-5 pb-5 text-[13px] leading-6 text-fg2">
          {data.notes || "یادداشتی ثبت نشده است."}
        </p>
      </Card>
    </>
  );
}
