"use client";

import Link from "next/link";
import { useState } from "react";
import type { TreatmentPlan } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
  DataTable,
  PageHeader,
  ProgressBar,
  SearchInput,
  type Column,
} from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { PlanStatusBadge } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { plansApi } from "@/features/treatment-plans/api";

/** The doctor's treatment plans with progress and patient links. */
export function DoctorPlans() {
  const { session } = useSession();
  const doctorId = session?.specialistId;
  const [q, setQ] = useState("");
  const { data, isLoading, error, refetch } = useQuery(
    `doctor:plans:list:${doctorId}:${q}`,
    () => plansApi.list({ specialistId: doctorId, q }),
    { enabled: Boolean(doctorId) },
  );

  const columns: Column<TreatmentPlan>[] = [
    {
      id: "title",
      header: "برنامه درمان",
      cell: (row) => (
        <Link
          href={`/doctor/plans/${row.id}`}
          className="font-medium text-fg transition hover:text-brand"
        >
          {row.title}
        </Link>
      ),
    },
    {
      id: "patient",
      header: "مراجع",
      cell: (row) => (
        <Link
          href={`/doctor/patients/${row.patientId}`}
          className="text-fg2 transition hover:text-brand"
        >
          {row.patientName}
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
          <div className="flex min-w-[150px] items-center gap-2">
            <ProgressBar value={value} className="flex-1" />
            <span className="whitespace-nowrap text-[11px] text-mute tabular">
              {formatNumber(row.completedSessions)}/{formatNumber(row.sessionsCount)}
            </span>
          </div>
        );
      },
    },
    { id: "start", header: "تاریخ شروع", cell: (row) => <DateCell value={row.startsAt} /> },
    {
      id: "action",
      header: "جزئیات",
      align: "end",
      cell: (row) => (
        <Link href={`/doctor/plans/${row.id}`} className="font-medium text-brand hover:underline">
          مشاهده
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="برنامه‌های درمان من"
        description="برنامه‌های درمانی که درمانگر آن‌ها شما هستید."
        meta={<Badge tone="neutral">{formatNumber(data?.total ?? 0)} برنامه</Badge>}
      />

      <ListCard
        title="لیست برنامه‌ها"
        description="جستجو روی عنوان برنامه یا نام مراجع"
        toolbar={
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="جستجوی عنوان یا مراجع…"
            className="w-[250px]"
          />
        }
      >
        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          minWidth="min-w-[920px]"
          maxHeight="max-h-[640px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              {q ? "برنامه‌ای با این عبارت پیدا نشد." : "هنوز برنامه درمانی برای شما ثبت نشده است."}
            </p>
          }
        />
      </ListCard>
    </>
  );
}
