"use client";

import Link from "next/link";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, Card, DataTable, PageHeader, ProgressBar, type Column } from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import { PlanStatusBadge } from "@/features/shared/status";
import type { TreatmentPlan } from "@/lib/api/types";
import { formatNumber } from "@/lib/format/numbers";
import { plansApi } from "@/features/treatment-plans/api";

/** The patient's treatment plans with progress and session counts. */
export function PortalPlans() {
  const { session } = useSession();
  const patientId = session?.patientId;
  const { data, isLoading, error, refetch } = useQuery(
    `portal:plans:list:${patientId}`,
    () => plansApi.list({ patientId }),
    { enabled: Boolean(patientId) },
  );

  const columns: Column<TreatmentPlan>[] = [
    {
      id: "title",
      header: "برنامه درمان",
      cell: (row) => (
        <Link
          href={`/portal/plans/${row.id}`}
          className="font-medium text-fg transition hover:text-brand"
        >
          {row.title}
        </Link>
      ),
    },
    {
      id: "specialist",
      header: "پزشک / درمانگر",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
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
        <Link href={`/portal/plans/${row.id}`} className="font-medium text-brand hover:underline">
          مشاهده
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="برنامه درمان من"
        description="برنامه‌های درمانی شما، تعداد جلسات و میزان پیشرفت."
        meta={<Badge tone="neutral">{formatNumber(data?.total ?? 0)} برنامه</Badge>}
      />

      <Card className="overflow-hidden">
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
              هنوز برنامه درمانی برای شما ثبت نشده است.
            </p>
          }
        />
      </Card>
    </>
  );
}
