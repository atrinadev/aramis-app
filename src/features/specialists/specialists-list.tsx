"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ActiveStatus, Specialist } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { Button, DataTable, PageHeader, SearchInput, Select, type Column } from "@/components/ui";
import { PersonCell } from "@/features/shared/cells";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import { ActiveStatusBadge, ACTIVE_STATUS, optionsOf } from "@/features/shared/status";
import { formatNumber, formatPercent } from "@/lib/format/numbers";
import { specialistsApi } from "./api";

export function SpecialistsList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ActiveStatus | "">("");

  const { data, isLoading, error, refetch } = useQuery(`specialists:list:${q}:${status}`, () =>
    specialistsApi.list({ q }),
  );
  const del = useDeleteAction({
    remove: specialistsApi.remove,
    invalidate: "specialists",
    entityLabel: "متخصص",
  });

  const columns: Column<Specialist>[] = [
    {
      id: "name",
      header: "نام",
      cell: (row) => (
        <Link href={`/specialists/${row.id}`}>
          <PersonCell name={row.name} meta={row.specialty} />
        </Link>
      ),
    },
    {
      id: "phone",
      header: "تلفن",
      cell: (row) => (
        <span dir="auto" className="tabular">
          {row.phone}
        </span>
      ),
    },
    {
      id: "license",
      header: "شماره نظام",
      cell: (row) => <span className="text-fg2 tabular">{row.licenseNo || "—"}</span>,
    },
    {
      id: "sessions",
      header: "جلسات",
      cell: (row) => <span className="tabular">{formatNumber(row.sessionsCount)}</span>,
    },
    {
      id: "share",
      header: "سهم کلینیک",
      cell: (row) => <span className="tabular">{formatPercent(row.clinicSharePct)}</span>,
    },
    { id: "status", header: "وضعیت", cell: (row) => <ActiveStatusBadge status={row.status} /> },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          viewHref={`/specialists/${row.id}`}
          viewLabel="پنل متخصص"
          editHref={`/specialists/${row.id}/edit`}
          onDelete={() => del.request(row.id, row.name)}
        />
      ),
    },
  ];

  const rows = useMemo(() => {
    const items = data?.items ?? [];
    return status ? items.filter((specialist) => specialist.status === status) : items;
  }, [data, status]);

  return (
    <>
      <PageHeader
        title="متخصصین"
        description="متخصصین کلینیک، سهم همکاری و وضعیت فعالیت آن‌ها را مدیریت کنید."
        actions={
          <Button href="/specialists/new" icon="plus">
            افزودن متخصص
          </Button>
        }
      />

      <ListCard
        title="لیست متخصصین کلینیک"
        description={data ? `${formatNumber(data.total)} متخصص` : undefined}
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی نام یا تخصص…"
              className="w-[230px]"
            />
            <div className="w-[150px]">
              <Select
                aria-label="وضعیت"
                value={status}
                onChange={(event) => setStatus(event.target.value as ActiveStatus | "")}
                options={optionsOf(ACTIVE_STATUS)}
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
          minWidth="min-w-[900px]"
          empty={<p className="py-12 text-center text-[13px] text-mute">متخصصی پیدا نشد.</p>}
        />
      </ListCard>
    </>
  );
}
