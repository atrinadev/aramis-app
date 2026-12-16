"use client";

import Link from "next/link";
import { useState } from "react";
import type { Appointment, AppointmentStatus } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, DataTable, PageHeader, SearchInput, Select, type Column } from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { APPOINTMENT_STATUS, AppointmentStatusBadge, optionsOf } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { appointmentsApi } from "@/features/appointments/api";

/** Read-only list of the doctor's own sessions, with status/search filters. */
export function DoctorAppointments() {
  const { session } = useSession();
  const doctorId = session?.specialistId;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<AppointmentStatus | "">("");
  const { data, isLoading, error, refetch } = useQuery(
    `doctor:appointments:list:${doctorId}:${q}:${status}`,
    () =>
      appointmentsApi.list({
        specialistId: doctorId,
        q,
        status,
        sort: "date-desc",
      }),
    { enabled: Boolean(doctorId) },
  );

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
    {
      id: "plan",
      header: "برنامه درمان",
      cell: (row) =>
        row.planId ? (
          <Link
            href={`/doctor/plans/${row.planId}`}
            className="font-medium text-brand hover:underline"
          >
            مشاهده برنامه
          </Link>
        ) : (
          <span className="text-mute">—</span>
        ),
    },
  ];

  return (
    <>
      <PageHeader
        title="نوبت‌های من"
        description="جلسات ثبت‌شده برای شما؛ فقط نوبت‌های مرتبط با پروفایل پزشکی شما نمایش داده می‌شود."
        meta={<Badge tone="neutral">{formatNumber(data?.total ?? 0)} نوبت</Badge>}
      />

      <ListCard
        title="لیست جلسات"
        description="برای مشاهده پرونده هر مراجع روی نام او کلیک کنید."
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی مراجع یا خدمت…"
              className="w-[230px]"
            />
            <div className="w-[150px]">
              <Select
                aria-label="وضعیت"
                value={status}
                onChange={(event) => setStatus(event.target.value as AppointmentStatus | "")}
                options={optionsOf(APPOINTMENT_STATUS)}
                placeholder="همه وضعیت‌ها"
              />
            </div>
          </>
        }
      >
        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          minWidth="min-w-[900px]"
          maxHeight="max-h-[640px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              {q || status ? "جلسه‌ای با این فیلتر پیدا نشد." : "هنوز جلسه‌ای برای شما ثبت نشده است."}
            </p>
          }
        />
      </ListCard>
    </>
  );
}
