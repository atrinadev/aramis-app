"use client";

import { useMemo } from "react";
import type { ClinicAdmin } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { Button, DataTable, PageHeader, type Column } from "@/components/ui";
import { PersonCell } from "@/features/shared/cells";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import { ActiveStatusBadge, AccessLevelBadge } from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { adminsApi } from "./api";

export function AdminsList() {
  const { data, isLoading, error, refetch } = useQuery("admins:list", () => adminsApi.list());
  const del = useDeleteAction({
    remove: adminsApi.remove,
    invalidate: "admins",
    entityLabel: "مدیر",
  });

  const columns: Column<ClinicAdmin>[] = [
    { id: "name", header: "نام", cell: (row) => <PersonCell name={row.name} /> },
    {
      id: "phone",
      header: "تلفن",
      cell: (row) => (
        <span dir="auto" className="tabular">
          {row.phone}
        </span>
      ),
    },
    { id: "role", header: "نقش", cell: (row) => <AccessLevelBadge role={row.role} /> },
    { id: "status", header: "وضعیت", cell: (row) => <ActiveStatusBadge status={row.status} /> },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          editHref={`/admins/${row.id}/edit`}
          onDelete={() => del.request(row.id, row.name)}
        />
      ),
    },
  ];

  const rows = useMemo(() => data?.items ?? [], [data]);

  return (
    <>
      <PageHeader
        title="مدیران"
        description="مدیران کلینیک و سطح دسترسی آن‌ها را مشاهده و مدیریت کنید."
        actions={
          <Button href="/admins/new" icon="plus">
            افزودن مدیر
          </Button>
        }
      />

      <ListCard
        title="لیست مدیران کلینیک"
        description={data ? `${formatNumber(data.total)} مدیر` : undefined}
      >
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          minWidth="min-w-[680px]"
          empty={<p className="py-12 text-center text-[13px] text-mute">مدیری ثبت نشده است.</p>}
        />
      </ListCard>
    </>
  );
}
