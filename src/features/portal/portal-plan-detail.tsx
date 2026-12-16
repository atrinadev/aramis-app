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
import { DateCell } from "@/features/shared/cells";
import { DetailGrid } from "@/features/shared/form-page";
import { AppointmentStatusBadge, PlanStatusBadge } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { plansApi } from "@/features/treatment-plans/api";
import { appointmentsApi } from "@/features/appointments/api";

/** Read-only treatment plan for the signed-in patient. */
export function PortalPlanDetail({ id }: { id: string }) {
  const { session } = useSession();
  const patientId = session?.patientId;
  const plan = useQuery(`portal:plan:${id}`, () => plansApi.get(id));
  const appointments = useQuery(`portal:plan:${id}:appointments`, () =>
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
        <Button href="/portal/plans" variant="outline" className="mt-4">
          بازگشت به برنامه‌های من
        </Button>
      </Card>
    );
  }

  if (patientId && plan.data.patientId !== patientId) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 px-6 py-14 text-center">
        <p className="text-[15px] font-bold text-fg">این برنامه متعلق به شما نیست</p>
        <Link href="/portal/plans" className="text-[13px] font-medium text-brand hover:underline">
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
      id: "specialist",
      header: "پزشک",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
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
        description="جزئیات برنامه درمان و جلسات شما"
        breadcrumb={[{ label: "برنامه درمان من", href: "/portal/plans" }, { label: data.title }]}
        meta={<PlanStatusBadge status={data.status} />}
        actions={
          <Button href="/portal/plans" variant="outline" icon="right">
            بازگشت
          </Button>
        }
      />

      <Card className="p-5">
        <DetailGrid
          items={[
            { label: "پزشک / درمانگر", value: data.specialistName },
            {
              label: "تعداد جلسات",
              value: `${formatNumber(data.completedSessions)} از ${formatNumber(data.sessionsCount)}`,
            },
            { label: "تاریخ شروع", value: <DateCell value={data.startsAt} /> },
            { label: "وضعیت", value: <PlanStatusBadge status={data.status} /> },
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
          title="جلسات این برنامه"
          description={
            appointments.data
              ? `${formatNumber(appointments.data.total)} جلسه برای این برنامه`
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
          minWidth="min-w-[620px]"
          maxHeight="max-h-[480px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">جلسه‌ای ثبت نشده است.</p>}
        />
      </Card>

      <Card>
        <CardHeader title="یادداشت برنامه" />
        <p className="px-5 pb-5 text-[13px] leading-6 text-fg2">
          {data.notes
            ? "برای مشاهده یادداشت‌های درمانگر با ایشان در جلسه بعدی صحبت کنید."
            : "یادداشتی برای این برنامه ثبت نشده است."}
        </p>
      </Card>
    </>
  );
}
