"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { StaffMember } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { Button, DataTable, PageHeader, SearchInput, type Column } from "@/components/ui";
import { PersonCell, DateCell } from "@/features/shared/cells";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import { AccessLevelBadge, ActiveStatusBadge } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { staffApi } from "./api";

export function StaffList() {
  const [q, setQ] = useState("");
  const { data, isLoading, error, refetch } = useQuery(`staff:list:${q}`, () =>
    staffApi.list({ q }),
  );
  const del = useDeleteAction({
    remove: staffApi.remove,
    invalidate: "staff",
    entityLabel: "پرسنل",
  });

  const columns: Column<StaffMember>[] = [
    {
      id: "name",
      header: "نام",
      cell: (row) => (
        <Link href={`/staff/${row.id}`}>
          <PersonCell name={row.name} meta={row.jobTitle} />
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
      id: "access",
      header: "سطح دسترسی",
      cell: (row) => <AccessLevelBadge role={row.accessLevel} />,
    },
    { id: "joined", header: "شروع همکاری", cell: (row) => <DateCell value={row.joinedAt} /> },
    { id: "status", header: "وضعیت", cell: (row) => <ActiveStatusBadge status={row.status} /> },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          viewHref={`/staff/${row.id}`}
          viewLabel="پنل پرسنل"
          editHref={`/staff/${row.id}/edit`}
          onDelete={() => del.request(row.id, row.name)}
        />
      ),
    },
  ];

  const rows = useMemo(() => data?.items ?? [], [data]);

  return (
    <>
      <PageHeader
        title="پرسنل"
        description="پرسنل کلینیک، سطح دسترسی و وضعیت همکاری آن‌ها را مدیریت کنید."
        actions={
          <Button href="/staff/new" icon="plus">
            افزودن پرسنل
          </Button>
        }
      />

      <ListCard
        title="لیست پرسنل کلینیک"
        description={data ? `${formatNumber(data.total)} نفر` : undefined}
        toolbar={
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="جستجوی نام یا سمت…"
            className="w-[230px]"
          />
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
          minWidth="min-w-[820px]"
          empty={<p className="py-12 text-center text-[13px] text-mute">پرسنلی پیدا نشد.</p>}
        />
      </ListCard>
    </>
  );
}
