"use client";

import { useState } from "react";
import type { AppointmentStatus, Assessment } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, DataTable, PageHeader, SearchInput, Select, type Column } from "@/components/ui";
import { DateCell, PersonCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { APPOINTMENT_STATUS, AppointmentStatusBadge, optionsOf } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { assessmentsApi } from "@/features/assessments/api";

/** Assessments assigned to the signed-in doctor. */
export function DoctorAssessments() {
  const { session } = useSession();
  const doctorId = session?.specialistId;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<AppointmentStatus | "">("");
  const { data, isLoading, error, refetch } = useQuery(
    `doctor:assessments:list:${doctorId}:${q}:${status}`,
    () => assessmentsApi.list({ specialistId: doctorId, q, status }),
    { enabled: Boolean(doctorId) },
  );

  const columns: Column<Assessment>[] = [
    {
      id: "patient",
      header: "مراجع",
      cell: (row) => <PersonCell name={row.patientName} meta={row.phone} />,
    },
    {
      id: "type",
      header: "نوع ارزیابی",
      cell: (row) => <span className="font-medium text-fg">{row.type}</span>,
    },
    { id: "date", header: "تاریخ و ساعت", cell: (row) => <DateCell value={row.startsAt} time /> },
    {
      id: "status",
      header: "وضعیت",
      cell: (row) => <AppointmentStatusBadge status={row.status} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="ارزیابی‌های من"
        description="ارزیابی‌هایی که به شما ارجاع شده‌اند."
        meta={<Badge tone="neutral">{formatNumber(data?.total ?? 0)} ارزیابی</Badge>}
      />

      <ListCard
        title="لیست ارزیابی‌ها"
        description="جستجو روی نام یا شماره تماس مراجع"
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی نام یا شماره تماس…"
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
          minWidth="min-w-[720px]"
          maxHeight="max-h-[640px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              {q || status
                ? "ارزیابی‌ای با این فیلتر پیدا نشد."
                : "هنوز ارزیابی‌ای برای شما ثبت نشده است."}
            </p>
          }
        />
      </ListCard>
    </>
  );
}
