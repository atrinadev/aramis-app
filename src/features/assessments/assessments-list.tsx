"use client";

import { useMemo, useState } from "react";
import type { AppointmentStatus, Assessment } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { Button, DataTable, PageHeader, SearchInput, Select, type Column } from "@/components/ui";
import { PersonCell, MoneyCell, DateCell } from "@/features/shared/cells";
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
import { assessmentsApi } from "./api";

export function AssessmentsList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<AppointmentStatus | "">("");

  const { data, isLoading, error, refetch } = useQuery(`assessments:list:${q}:${status}`, () =>
    assessmentsApi.list({ q, status }),
  );

  const del = useDeleteAction({
    remove: assessmentsApi.remove,
    invalidate: "assessments",
    entityLabel: "ارزیابی",
  });

  const columns: Column<Assessment>[] = [
    {
      id: "name",
      header: "نام و نام خانوادگی",
      cell: (row) => <PersonCell name={row.patientName} meta={row.phone} />,
    },
    {
      id: "specialist",
      header: "متخصص",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
    },
    {
      id: "type",
      header: "نوع ارزیابی",
      cell: (row) => <span className="text-fg2">{row.type}</span>,
    },
    { id: "when", header: "تاریخ و ساعت", cell: (row) => <DateCell value={row.startsAt} time /> },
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
          editHref={`/assessments/${row.id}/edit`}
          onDelete={() => del.request(row.id, `${row.patientName} · ${formatDate(row.startsAt)}`)}
        />
      ),
    },
  ];

  const rows = useMemo(() => data?.items ?? [], [data]);

  return (
    <>
      <PageHeader
        title="ارزیابی‌ها"
        description="ارزیابی‌های کلینیک را مشاهده، فیلتر و مدیریت کنید."
        actions={
          <Button href="/assessments/new" icon="plus">
            افزودن ارزیابی
          </Button>
        }
      />

      <ListCard
        title="لیست ارزیابی‌های کلینیک"
        description={data ? `${formatNumber(data.total)} ارزیابی` : undefined}
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی نام یا شماره تماس…"
              className="w-[220px]"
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
          rows={rows}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          maxHeight="max-h-[640px]"
          minWidth="min-w-[980px]"
          empty={
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <p className="text-sm font-medium text-fg">ارزیابی‌ای پیدا نشد</p>
              <p className="text-[12px] text-mute">
                فیلترها را تغییر دهید یا یک ارزیابی جدید ثبت کنید.
              </p>
            </div>
          }
        />
      </ListCard>
    </>
  );
}
