"use client";

import { useMemo, useState } from "react";
import type { Appointment, AppointmentStatus } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { Button, DataTable, PageHeader, SearchInput, Select, type Column } from "@/components/ui";
import { PersonCell, MoneyCell, TimeCell } from "@/features/shared/cells";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import {
  AppointmentStatusBadge,
  PaymentStatusBadge,
  APPOINTMENT_STATUS,
  optionsOf,
} from "@/features/shared/status";
import { formatDate } from "@/lib/format/dates";
import { formatNumber } from "@/lib/format/numbers";
import { appointmentsApi } from "./api";

type Period = "all" | "today" | "upcoming";
type Sort = "date-asc" | "date-desc";

const PERIODS: { value: Period; label: string }[] = [
  { value: "all", label: "همه" },
  { value: "today", label: "امروز" },
  { value: "upcoming", label: "آینده" },
];

export function AppointmentsList() {
  const [q, setQ] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [status, setStatus] = useState<AppointmentStatus | "">("");
  const [sort, setSort] = useState<Sort>("date-desc");

  const key = `appointments:list:${q}:${period}:${status}:${sort}`;
  const { data, isLoading, error, refetch } = useQuery(key, () =>
    appointmentsApi.list({
      q,
      period: period === "all" ? undefined : period,
      status,
      sort,
    }),
  );

  const del = useDeleteAction({
    remove: appointmentsApi.remove,
    invalidate: "appointments",
    entityLabel: "نوبت",
    description: (name) =>
      name
        ? `نوبت «${name}» حذف خواهد شد. این عملیات قابل بازگشت نیست.`
        : "این عملیات قابل بازگشت نیست.",
  });

  const columns: Column<Appointment>[] = [
    {
      id: "patient",
      header: "مراجع",
      cell: (row) => <PersonCell name={row.patientName} meta={row.serviceTitle} />,
    },
    {
      id: "specialist",
      header: "متخصص",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
    },
    {
      id: "when",
      header: "تاریخ و ساعت",
      cell: (row) => (
        <span className="flex flex-col leading-5">
          <span className="whitespace-nowrap text-fg">{formatDate(row.startsAt)}</span>
          <TimeCell value={row.startsAt} />
        </span>
      ),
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
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          editHref={`/appointments/${row.id}/edit`}
          onDelete={() => del.request(row.id, `${row.patientName} · ${formatDate(row.startsAt)}`)}
        />
      ),
    },
  ];

  const rows = useMemo(() => data?.items ?? [], [data]);

  return (
    <>
      <PageHeader
        title="نوبت‌ها"
        description="تمامی نوبت‌های کلینیک را با مشخصات کامل مشاهده، فیلتر و مدیریت کنید."
        actions={
          <Button href="/appointments/new" icon="plus">
            افزودن نوبت
          </Button>
        }
      />

      <ListCard
        title="لیست نوبت‌های کلینیک"
        description={data ? `${formatNumber(data.total)} نوبت` : undefined}
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی مراجع یا متخصص…"
              className="w-[220px]"
            />
            <div className="w-[130px]">
              <Select
                aria-label="بازه نمایش"
                value={period}
                onChange={(event) => setPeriod(event.target.value as Period)}
                options={PERIODS}
              />
            </div>
            <div className="w-[150px]">
              <Select
                aria-label="وضعیت"
                value={status}
                onChange={(event) => setStatus(event.target.value as AppointmentStatus | "")}
                options={optionsOf(APPOINTMENT_STATUS)}
                placeholder="همه وضعیت‌ها"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              icon="updown"
              onClick={() =>
                setSort((current) => (current === "date-asc" ? "date-desc" : "date-asc"))
              }
            >
              {sort === "date-asc" ? "قدیمی‌ترین" : "جدیدترین"}
            </Button>
          </>
        }
      >
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          maxHeight="max-h-[640px]"
          minWidth="min-w-[980px]"
          empty={
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <p className="text-sm font-medium text-fg">نوبتی پیدا نشد</p>
              <p className="text-[12px] text-mute">
                فیلترها را تغییر دهید یا یک نوبت جدید ثبت کنید.
              </p>
            </div>
          }
        />
      </ListCard>
    </>
  );
}
