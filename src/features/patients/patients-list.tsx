"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { Patient } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { Badge, Button, DataTable, PageHeader, SearchInput, type Column } from "@/components/ui";
import { PersonCell, DateCell } from "@/features/shared/cells";
import { ListCard, RowActions } from "@/features/shared/list-card";
import { useDeleteAction } from "@/features/shared/use-delete-action";
import { formatNumber } from "@/lib/format/numbers";
import { patientsApi } from "./api";

function PatientsListInner() {
  const initialQuery = useSearchParams().get("q")?.trim() ?? "";
  const [q, setQ] = useState(initialQuery);
  const [sort, setSort] = useState<"name-asc" | "name-desc">("name-asc");

  const { data, isLoading, error, refetch } = useQuery(`patients:list:${q}:${sort}`, () =>
    patientsApi.list({ q, sort }),
  );
  const del = useDeleteAction({
    remove: patientsApi.remove,
    invalidate: "patients",
    entityLabel: "مراجع",
  });

  const columns: Column<Patient>[] = [
    {
      id: "name",
      header: "نام",
      cell: (row) => (
        <Link href={`/patients/${row.id}`} className="block">
          <PersonCell name={row.name} meta={row.job || undefined} />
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
    { id: "birth", header: "تاریخ تولد", cell: (row) => <DateCell value={row.birthDate} /> },
    {
      id: "gender",
      header: "جنسیت",
      cell: (row) => (
        <Badge tone={row.gender === "female" ? "violet" : "info"}>
          {row.gender === "female" ? "زن" : "مرد"}
        </Badge>
      ),
    },
    {
      id: "address",
      header: "آدرس",
      cell: (row) => (
        <span className="line-clamp-1 max-w-[220px] text-mute">{row.address || "—"}</span>
      ),
    },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <RowActions
          viewHref={`/patients/${row.id}`}
          viewLabel="پنل مراجع"
          editHref={`/patients/${row.id}/edit`}
          onDelete={() => del.request(row.id, row.name)}
        />
      ),
    },
  ];

  const rows = useMemo(() => data?.items ?? [], [data]);

  return (
    <>
      <PageHeader
        title="مراجعان"
        description="تمامی مراجعان کلینیک را با مشخصات کامل مشاهده و مدیریت کنید."
        actions={
          <Button href="/patients/new" icon="plus">
            افزودن مراجع
          </Button>
        }
      />

      <ListCard
        title="لیست مراجعان کلینیک"
        description={data ? `${formatNumber(data.total)} مراجع` : undefined}
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی نام یا شماره تماس…"
              className="w-[230px]"
            />
            <Button
              variant="outline"
              size="sm"
              icon="updown"
              onClick={() =>
                setSort((current) => (current === "name-asc" ? "name-desc" : "name-asc"))
              }
            >
              {sort === "name-asc" ? "نام، صعودی" : "نام، نزولی"}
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
          minWidth="min-w-[880px]"
          empty={
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <p className="text-sm font-medium text-fg">
                {q ? `مراجعی با عبارت «${q}» پیدا نشد` : "مراجعی ثبت نشده است"}
              </p>
              <p className="text-[12px] text-mute">می‌توانید یک مراجع جدید ثبت کنید.</p>
            </div>
          }
        />
      </ListCard>
    </>
  );
}

export function PatientsList() {
  return (
    <Suspense>
      <PatientsListInner />
    </Suspense>
  );
}
