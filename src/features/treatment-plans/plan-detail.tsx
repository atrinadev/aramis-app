"use client";

import { useQuery } from "@/lib/hooks/use-query";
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
import { Icon } from "@/components/icons";
import type { Appointment } from "@/lib/api/types";
import { DateCell, MoneyCell, PersonCell } from "@/features/shared/cells";
import {
  AppointmentStatusBadge,
  PaymentStatusBadge,
  PlanStatusBadge,
} from "@/features/shared/status";
import { DetailGrid } from "@/features/shared/form-page";
import { formatNumber } from "@/lib/format/numbers";
import { plansApi } from "./api";
import { appointmentsApi } from "@/features/appointments/api";

export function PlanDetail({ id }: { id: string }) {
  const plan = useQuery(`plans:detail:${id}`, () => plansApi.get(id));
  const appointments = useQuery(`appointments:plan:${id}`, () =>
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
        <Button href="/treatment-plans" variant="outline" className="mt-4">
          بازگشت به لیست
        </Button>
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
      header: "متخصص",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
    },
    {
      id: "room",
      header: "محل برگزاری",
      cell: (row) => <span className="text-fg2">{row.roomName ?? "—"}</span>,
    },
    {
      id: "status",
      header: "وضعیت",
      cell: (row) => <AppointmentStatusBadge status={row.status} />,
    },
    {
      id: "payment",
      header: "پرداخت",
      cell: (row) => <PaymentStatusBadge status={row.paymentStatus} />,
    },
    {
      id: "amount",
      header: "مبلغ",
      align: "end",
      cell: (row) => <MoneyCell value={row.amount} unit />,
    },
  ];

  return (
    <>
      <PageHeader
        title={data.title}
        description="جزئیات و روند جلسات این برنامه درمان"
        breadcrumb={[{ label: "برنامه‌های درمان", href: "/treatment-plans" }, { label: data.title }]}
        meta={<PlanStatusBadge status={data.status} />}
        actions={
          <>
            <Button href="/treatment-plans" variant="outline" icon="right">
              بازگشت
            </Button>
            <Button href={`/treatment-plans/${data.id}/edit`} icon="pencil">
              ویرایش برنامه
            </Button>
          </>
        }
      />

      <Card className="p-5">
        <DetailGrid
          items={[
            { label: "مراجع", value: <PersonCell name={data.patientName} avatar={false} /> },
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
          title="جلسات برنامه درمان"
          description={
            appointments.data
              ? `${formatNumber(appointments.data.total)} جلسه متصل به این برنامه`
              : undefined
          }
          action={
            <Button href="/appointments/new" variant="outline" size="sm" icon="plus">
              ثبت جلسه
            </Button>
          }
        />
        <DataTable
          columns={columns}
          rows={appointments.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={appointments.isLoading}
          error={appointments.error}
          onRetry={appointments.refetch}
          minWidth="min-w-[780px]"
          empty={
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Icon name="calendar" size={20} className="text-soft" />
              <p className="text-[13px] text-mute">جلسه‌ای به این برنامه متصل نشده است.</p>
            </div>
          }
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
