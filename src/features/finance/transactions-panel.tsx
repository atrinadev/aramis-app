"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Transaction, TransactionDirection } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { Badge, DataTable, SearchInput, SegmentedTabs, type Column } from "@/components/ui";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { TablePagination } from "@/features/shared/table-pagination";
import { DateRangeFilter } from "@/features/shared/date-range-filter";
import { useTablePaging } from "@/features/shared/use-table-paging";
import { TransactionDirectionBadge, TransactionMethodBadge } from "@/features/shared/status";
import { isInDateRange } from "@/lib/format/dates";
import { formatMoney, formatNumber, toLatinDigits } from "@/lib/format/numbers";
import { transactionUnallocated } from "@/lib/finance/calculations";
import { financeApi } from "./api";

/** Transactions tab: incoming/outgoing tables with independent filters. */
export function TransactionsPanel() {
  const [direction, setDirection] = useState<TransactionDirection>("in");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery(
    `financial-docs:transactions:${direction}`,
    () => financeApi.transactions({ direction }),
  );

  const filtered = useMemo(() => {
    const term = toLatinDigits(q.trim());
    return (data?.items ?? []).filter((row) => {
      if (!isInDateRange(row.occurredAt, from, to)) return false;
      if (!term) return true;
      return toLatinDigits(
        `${row.number} ${row.title} ${row.patientName ?? ""} ${row.specialistName ?? ""} ${
          row.counterpartyName ?? ""
        } ${row.method}`,
      ).includes(term);
    });
  }, [data, q, from, to]);

  const paging = useTablePaging<Transaction>(filtered, {
    initialSort: { id: "date", direction: "desc" },
    sorters: {
      date: (row) => row.occurredAt,
      number: (row) => Number(toLatinDigits(row.number).replace(/\D/g, "")) || 0,
      amount: (row) => row.amount,
      unallocated: (row) => transactionUnallocated(row),
    },
  });

  const total = filtered.reduce((sum, row) => sum + row.amount, 0);
  const unallocated = filtered.reduce((sum, row) => sum + transactionUnallocated(row), 0);

  const columns: Column<Transaction>[] = [
    {
      id: "number",
      header: "شماره",
      sortable: true,
      cell: (row) => (
        <Link
          href={`/financial-docs/transaction/${row.id}`}
          className="font-medium text-brand hover:underline tabular"
        >
          {row.number}
        </Link>
      ),
    },
    {
      id: "date",
      header: "تاریخ",
      sortable: true,
      cell: (row) => <DateCell value={row.occurredAt} />,
    },
    {
      id: "title",
      header: "شرح",
      cell: (row) => <span className="font-medium text-fg">{row.title}</span>,
    },
    {
      id: "counterparty",
      header: direction === "in" ? "پرداخت‌کننده" : "دریافت‌کننده",
      cell: (row) => (
        <span className="text-fg2">
          {row.counterpartyName ?? row.patientName ?? row.specialistName ?? "—"}
        </span>
      ),
    },
    {
      id: "method",
      header: "روش",
      cell: (row) => <TransactionMethodBadge method={row.method} />,
    },
    {
      id: "amount",
      header: "مبلغ",
      align: "end",
      sortable: true,
      cell: (row) => (
        <MoneyCell
          value={row.amount}
          unit
          tone={row.direction === "in" ? "positive" : "negative"}
        />
      ),
    },
    {
      id: "allocated",
      header: "تخصیص‌یافته",
      align: "end",
      cell: (row) => <MoneyCell value={row.amount - transactionUnallocated(row)} unit />,
    },
    {
      id: "unallocated",
      header: "بدون تخصیص",
      align: "end",
      sortable: true,
      cell: (row) => {
        const value = transactionUnallocated(row);
        return value > 0 ? (
          <span className="font-medium text-warn tabular">{formatMoney(value)}</span>
        ) : (
          <span className="text-ok">کامل</span>
        );
      },
    },
    {
      id: "direction",
      header: "نوع",
      cell: (row) => <TransactionDirectionBadge direction={row.direction} />,
    },
  ];

  return (
    <ListCard
      title={direction === "in" ? "تراکنش‌های ورودی" : "تراکنش‌های خروجی"}
      description={
        data
          ? `${formatNumber(filtered.length)} تراکنش · جمع ${formatMoney(total)} · بدون تخصیص ${formatMoney(unallocated)}`
          : undefined
      }
      toolbar={
        <>
          <SegmentedTabs
            ariaLabel="نوع تراکنش"
            size="sm"
            value={direction}
            onChange={(next) => {
              setDirection(next);
              paging.setPage(1);
            }}
            items={[
              { value: "in", label: "ورودی" },
              { value: "out", label: "خروجی" },
            ]}
          />
          <SearchInput
            value={q}
            onChange={(value) => {
              setQ(value);
              paging.setPage(1);
            }}
            placeholder="جستجوی شماره، شرح یا طرف حساب…"
            className="w-[230px]"
          />
          <DateRangeFilter
            from={from}
            to={to}
            onChange={(nextFrom, nextTo) => {
              setFrom(nextFrom);
              setTo(nextTo);
              paging.setPage(1);
            }}
          />
          {unallocated > 0 && <Badge tone="warning">{formatMoney(unallocated)} بدون تخصیص</Badge>}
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
        minWidth="min-w-[1180px]"
        empty={
          <p className="py-12 text-center text-[13px] text-mute">
            {q || from || to
              ? "تراکنشی با این فیلترها پیدا نشد."
              : direction === "in"
                ? "تراکنش ورودی ثبت نشده است."
                : "تراکنش خروجی ثبت نشده است."}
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
