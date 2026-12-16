"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PlanStatus, TreatmentPlan } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Button,
  Combobox,
  DataTable,
  OPTIONS_LIMIT,
  PageHeader,
  ProgressBar,
  SearchInput,
  Select,
  type Column,
} from "@/components/ui";
import { PersonCell, DateCell } from "@/features/shared/cells";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import { PlanStatusBadge, PLAN_STATUS, optionsOf } from "@/features/shared/status";
import { specialistOption } from "@/features/shared/combobox-options";
import { formatNumber } from "@/lib/format/numbers";
import { plansApi } from "./api";
import { specialistsApi } from "@/features/specialists/api";

export function PlansList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PlanStatus | "">("");
  const [specialistId, setSpecialistId] = useState("");

  const { data, isLoading, error, refetch } = useQuery(
    `plans:list:${q}:${status}:${specialistId}`,
    () => plansApi.list({ q, status, specialistId: specialistId || undefined }),
  );

  const del = useDeleteAction({
    remove: plansApi.remove,
    invalidate: "plans",
    entityLabel: "برنامه درمان",
  });

  const columns: Column<TreatmentPlan>[] = [
    {
      id: "title",
      header: "عنوان",
      cell: (row) => (
        <Link
          href={`/treatment-plans/${row.id}`}
          className="font-medium text-brand hover:underline"
        >
          {row.title}
        </Link>
      ),
    },
    { id: "patient", header: "مراجع", cell: (row) => <PersonCell name={row.patientName} /> },
    {
      id: "specialist",
      header: "درمانگر",
      cell: (row) => <span className="text-fg2">{row.specialistName}</span>,
    },
    { id: "status", header: "وضعیت", cell: (row) => <PlanStatusBadge status={row.status} /> },
    {
      id: "sessions",
      header: "جلسات",
      width: "w-[150px]",
      cell: (row) => (
        <div className="flex min-w-[110px] flex-col gap-1">
          <span className="text-[11px] text-mute tabular">
            {formatNumber(row.completedSessions)} از {formatNumber(row.sessionsCount)}
          </span>
          <ProgressBar
            value={row.completedSessions}
            max={row.sessionsCount}
            tone={row.status === "completed" ? "success" : "brand"}
            className="h-1.5"
          />
        </div>
      ),
    },
    { id: "start", header: "تاریخ شروع", cell: (row) => <DateCell value={row.startsAt} /> },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          viewHref={`/treatment-plans/${row.id}`}
          editHref={`/treatment-plans/${row.id}/edit`}
          onDelete={() => del.request(row.id, row.title)}
        />
      ),
    },
  ];

  const rows = useMemo(() => data?.items ?? [], [data]);

  return (
    <>
      <PageHeader
        title="برنامه‌های درمان"
        description="برنامه‌های درمان کلینیک، روند جلسات و وضعیت هر برنامه را مدیریت کنید."
        actions={
          <Button href="/treatment-plans/new" icon="plus">
            افزودن برنامه درمان
          </Button>
        }
      />

      <ListCard
        title="لیست برنامه‌های درمان"
        description={data ? `${formatNumber(data.total)} برنامه` : undefined}
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی عنوان یا مراجع…"
              className="w-[210px]"
            />
            <div className="w-[150px]">
              <Select
                aria-label="وضعیت"
                value={status}
                onChange={(event) => setStatus(event.target.value as PlanStatus | "")}
                options={optionsOf(PLAN_STATUS)}
                placeholder="همه وضعیت‌ها"
              />
            </div>
            <div className="w-[190px]">
              <Combobox
                placeholder="همه درمانگران"
                searchPlaceholder="جستجوی درمانگر…"
                value={specialistId}
                fetchOptions={async (query: string) => {
                  const result = await specialistsApi.list({
                    q: query,
                    limit: OPTIONS_LIMIT,
                  });
                  return { items: result.items.map(specialistOption), total: result.total };
                }}
                onChange={(value) => setSpecialistId(value)}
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
              <p className="text-sm font-medium text-fg">برنامه‌ای پیدا نشد</p>
              <p className="text-[12px] text-mute">
                فیلترها را تغییر دهید یا یک برنامه درمان جدید بسازید.
              </p>
            </div>
          }
        />
      </ListCard>
    </>
  );
}
