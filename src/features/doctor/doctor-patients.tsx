"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Appointment, Patient } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, DataTable, PageHeader, SearchInput, type Column } from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { formatNumber } from "@/lib/format/numbers";
import { patientsApi } from "@/features/patients/api";
import { appointmentsApi } from "@/features/appointments/api";

/** Patients who have at least one session with the signed-in doctor. */
export function DoctorPatients() {
  const { session } = useSession();
  const doctorId = session?.specialistId;
  const initialQuery = useSearchParams().get("q")?.trim() ?? "";
  const [q, setQ] = useState(initialQuery);

  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);

  const patients = useQuery(
    `doctor:patients:list:${doctorId}:${q}`,
    () => patientsApi.list({ specialistId: doctorId, q, sort: "name-asc" }),
    { enabled: Boolean(doctorId) },
  );
  const appointments = useQuery(
    `doctor:appointments:all:${doctorId}`,
    () => appointmentsApi.list({ specialistId: doctorId }),
    { enabled: Boolean(doctorId) },
  );

  const stats = useMemo(() => {
    const map = new Map<string, { count: number; last?: Appointment }>();
    for (const appointment of appointments.data?.items ?? []) {
      const entry = map.get(appointment.patientId) ?? { count: 0 };
      entry.count += 1;
      if (!entry.last || appointment.startsAt > entry.last.startsAt) entry.last = appointment;
      map.set(appointment.patientId, entry);
    }
    return map;
  }, [appointments.data]);

  const columns: Column<Patient>[] = [
    {
      id: "name",
      header: "مراجع",
      cell: (row) => (
        <Link
          href={`/doctor/patients/${row.id}`}
          className="font-medium text-fg transition hover:text-brand"
        >
          {row.name}
        </Link>
      ),
    },
    {
      id: "phone",
      header: "شماره تماس",
      cell: (row) => (
        <span className="tabular" dir="auto">
          {row.phone}
        </span>
      ),
    },
    {
      id: "job",
      header: "شغل",
      cell: (row) => <span className="text-fg2">{row.job || "—"}</span>,
    },
    {
      id: "sessions",
      header: "جلسات با من",
      cell: (row) => (
        <span className="tabular">{formatNumber(stats.get(row.id)?.count ?? 0)} جلسه</span>
      ),
    },
    {
      id: "last",
      header: "آخرین جلسه",
      cell: (row) => {
        const last = stats.get(row.id)?.last;
        return last ? (
          <DateCell value={last.startsAt} time />
        ) : (
          <span className="text-mute">—</span>
        );
      },
    },
    {
      id: "action",
      header: "پرونده",
      align: "end",
      cell: (row) => (
        <Link
          href={`/doctor/patients/${row.id}`}
          className="font-medium text-brand hover:underline"
        >
          مشاهده پرونده
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="مراجعان من"
        description="مراجعانی که با شما جلسه داشته‌اند؛ برای دیدن پرونده درمانی روی نام آن‌ها کلیک کنید."
        meta={<Badge tone="neutral">{formatNumber(patients.data?.total ?? 0)} مراجع</Badge>}
      />

      <ListCard
        title="لیست مراجعان"
        description="جستجو روی نام یا شماره تماس"
        toolbar={
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="جستجوی نام یا شماره تماس…"
            className="w-[250px]"
          />
        }
      >
        <DataTable
          columns={columns}
          rows={patients.data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={patients.isLoading}
          error={patients.error}
          onRetry={patients.refetch}
          minWidth="min-w-[900px]"
          maxHeight="max-h-[640px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              {q ? "مراجعی با این مشخصات پیدا نشد." : "هنوز مراجعی با شما جلسه نداشته است."}
            </p>
          }
        />
      </ListCard>
    </>
  );
}
