"use client";

import type { Appointment } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, DataTable, PageHeader, type Column } from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { AppointmentStatusBadge, PaymentStatusBadge } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { appointmentsApi } from "@/features/appointments/api";

/** Read-only appointment history for the signed-in patient. */
export function PortalAppointments() {
  const { session } = useSession();
  const patientId = session?.patientId;
  const { data, isLoading, error, refetch } = useQuery(
    `portal:appointments:list:${patientId}`,
    () => appointmentsApi.list({ patientId, sort: "date-desc" }),
    { enabled: Boolean(patientId) },
  );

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
    {
      id: "payment",
      header: "پرداخت",
      cell: (row) => <PaymentStatusBadge status={row.paymentStatus} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="نوبت‌های من"
        description="جلسات ثبت‌شده برای شما؛ برای تغییر یا لغو نوبت با پذیرش کلینیک تماس بگیرید."
        meta={<Badge tone="neutral">{formatNumber(data?.total ?? 0)} نوبت</Badge>}
      />

      <ListCard title="لیست نوبت‌ها" description="نوبت‌های گذشته و آینده شما">
        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          minWidth="min-w-[860px]"
          maxHeight="max-h-[640px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              هنوز نوبتی برای شما ثبت نشده است.
            </p>
          }
        />
      </ListCard>
    </>
  );
}
