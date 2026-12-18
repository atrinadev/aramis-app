"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Settlement, SettlementStatus } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { DataTable, SearchInput, Select, type Column } from "@/components/ui";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { TablePagination } from "@/features/shared/table-pagination";
import { DateRangeFilter } from "@/features/shared/date-range-filter";
import { useTablePaging } from "@/features/shared/use-table-paging";
import { SettlementStatusBadge, SETTLEMENT_STATUS, optionsOf } from "@/features/shared/status";
import { formatDate, isInDateRange } from "@/lib/format/dates";
import { formatMoney, formatNumber, toLatinDigits } from "@/lib/format/numbers";
import { settlementTotals } from "@/lib/finance/calculations";
import { financeApi } from "./api";

/** Settlements tab with its own search, status/date filters, sorting and pager. */
export function SettlementsPanel() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<SettlementStatus | "">("");
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery("settlements:list:panel", () =>
    financeApi.settlements(),
  );

  const filtered = useMemo(() => {
    const term = toLatinDigits(q.trim());
    return (data?.items ?? []).filter((settlement) => {
      if (status && settlement.status !== status) return false;
      if (!isInDateRange(settlement.periodEnd, from, to)) return false;
      if (!term) return true;
      return toLatinDigits(`${settlement.number} ${settlement.specialistName}`).includes(term);
    });
  }, [data, q, status, from, to]);

  const paging = useTablePaging<Settlement>(filtered, {
    initialSort: { id: "periodEnd", direction: "desc" },
    sorters: {
      number: (row) => Number(toLatinDigits(row.number).replace(/\D/g, "")) || 0,
      specialistName: (row) => row.specialistName,
      createdAt: (row) => row.createdAt,
      periodEnd: (row) => row.periodEnd,
      entitlement: (row) => row.totalEntitlement,
      paid: (row) => row.paid,
      balance: (row) => settlementTotals(row).balance,
    },
  });

  const payable = filtered
    .filter((settlement) => settlement.status !== "cancelled")
    .reduce((sum, settlement) => sum + settlementTotals(settlement).balance, 0);

  const columns: Column<Settlement>[] = [
    {
      id: "number",
      header: "شماره",
      sortable: true,
      cell: (row) => (
        <Link
          href={`/settlements/${row.id}`}
          className="font-semibold text-brand hover:underline tabular"
        >
          {row.number}
        </Link>
      ),
    },
    {
      id: "specialistName",
      header: "متخصص",
      sortable: true,
      cell: (row) => <span className="font-medium text-fg">{row.specialistName}</span>,
    },
    {
      id: "periodEnd",
      header: "دوره تسویه",
      sortable: true,
      cell: (row) => (
        <span className="whitespace-nowrap text-[11.5px] text-fg2">
          {formatDate(row.periodStart)} — {formatDate(row.periodEnd)}
        </span>
      ),
    },
    {
      id: "sessions",
      header: "جلسات",
      cell: (row) => <span className="tabular">{formatNumber(row.lines.length)}</span>,
    },
    {
      id: "entitlement",
      header: "سهم متخصص",
      align: "end",
      sortable: true,
      cell: (row) => <MoneyCell value={row.totalEntitlement} unit />,
    },
    {
      id: "paid",
      header: "پرداخت‌شده",
      align: "end",
      sortable: true,
      cell: (row) => <MoneyCell value={row.paid} unit tone="positive" />,
    },
    {
      id: "balance",
      header: "مانده",
      align: "end",
      sortable: true,
      cell: (row) => {
        const balance = settlementTotals(row).balance;
        return balance > 0 ? (
          <MoneyCell value={balance} unit tone="negative" />
        ) : (
          <span className="text-ok">تسویه شد</span>
        );
      },
    },
    {
      id: "status",
      header: "وضعیت",
      cell: (row) => <SettlementStatusBadge status={row.status} />,
    },
    {
      id: "actions",
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <Link href={`/settlements/${row.id}`} className="font-medium text-brand hover:underline">
          مشاهده
        </Link>
      ),
    },
  ];

  return (
    <ListCard
      title="دفتر تسویه متخصصان"
      description={
        data
          ? `${formatNumber(filtered.length)} تسویه · بدهی باز ${formatMoney(payable)}`
          : undefined
      }
      toolbar={
        <>
          <SearchInput
            value={q}
            onChange={(value) => {
              setQ(value);
              paging.setPage(1);
            }}
            placeholder="جستجوی شماره یا متخصص…"
            className="w-[200px]"
          />
          <div className="w-[160px]">
            <Select
              aria-label="وضعیت تسویه"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as SettlementStatus | "");
                paging.setPage(1);
              }}
              options={optionsOf(SETTLEMENT_STATUS)}
              placeholder="همه وضعیت‌ها"
            />
          </div>
          <DateRangeFilter
            from={from}
            to={to}
            onChange={(nextFrom, nextTo) => {
              setFrom(nextFrom);
              setTo(nextTo);
              paging.setPage(1);
            }}
          />
        </>
      }
    >
      <DataTable
        columns={columns}
        rows={paging.rows}
        getRowKey={(row) => row.id}
        isLoading={isLoading}
        error={error}
        onRetry={refetch}
        sort={paging.sortState}
        maxHeight="max-h-[560px]"
        minWidth="min-w-[1120px]"
        empty={
          <p className="py-12 text-center text-[13px] text-mute">
            {q || status || from || to
              ? "تسویه‌ای با این فیلترها پیدا نشد."
              : "هنوز تسویه‌ای ایجاد نشده است."}
          </p>
        }
      />
      <TablePagination
        page={paging.page}
        pageCount={paging.pageCount}
        pageSize={paging.pageSize}
        total={paging.total}
        onPageChange={paging.setPage}
        onPageSizeChange={(size) => {
          paging.setPageSize(size);
          paging.setPage(1);
        }}
      />
    </ListCard>
  );
}
