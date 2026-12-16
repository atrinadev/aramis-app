"use client";

import Link from "next/link";
import { useState } from "react";
import type { Transaction, TransactionDirection } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchInput,
  SegmentedTabs,
  type Column,
} from "@/components/ui";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { TransactionDirectionBadge, TransactionMethodBadge } from "@/features/shared/status";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { transactionUnallocated } from "@/lib/finance/calculations";
import { financeApi } from "./api";

/** All actual money movements, with explicit allocation/unallocated amounts. */
export function FinancialDocs() {
  const [direction, setDirection] = useState<TransactionDirection>("in");
  const [q, setQ] = useState("");

  const { data, isLoading, error, refetch } = useQuery(`financial-docs:${direction}:${q}`, () =>
    financeApi.transactions({ direction, q }),
  );

  const rows = data?.items ?? [];
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const unallocated = rows.reduce((sum, row) => sum + transactionUnallocated(row), 0);

  const columns: Column<Transaction>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) => (
        <Link
          href={`/financial-docs/transaction/${row.id}`}
          className="font-medium text-brand hover:underline tabular"
        >
          {row.number}
        </Link>
      ),
    },
    { id: "date", header: "تاریخ", cell: (row) => <DateCell value={row.occurredAt} /> },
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
      id: "amount",
      header: "مبلغ",
      align: "end",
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
      cell: (row) => {
        const value = transactionUnallocated(row);
        return value > 0 ? (
          <span className="font-medium text-warn tabular">{formatMoney(value)}</span>
        ) : (
          <span className="text-ok">کامل</span>
        );
      },
    },
    { id: "method", header: "روش", cell: (row) => <TransactionMethodBadge method={row.method} /> },
    {
      id: "direction",
      header: "نوع",
      cell: (row) => <TransactionDirectionBadge direction={row.direction} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="اسناد مالی"
        description="دریافت‌ها و پرداخت‌های واقعی کلینیک؛ هر تراکنش می‌تواند به یک یا چند سند تخصیص یابد."
        actions={
          <Button href="/financial-docs/new" icon="plus">
            ثبت تراکنش
          </Button>
        }
      />

      <ListCard
        title={direction === "in" ? "دریافت‌ها" : "پرداخت‌ها"}
        description={
          data
            ? `${formatNumber(rows.length)} تراکنش · جمع ${formatMoney(total)} · بدون تخصیص ${formatMoney(unallocated)}`
            : undefined
        }
        toolbar={
          <>
            <SegmentedTabs
              ariaLabel="نوع سند مالی"
              value={direction}
              onChange={setDirection}
              items={[
                { value: "in", label: "ورودی" },
                { value: "out", label: "خروجی" },
              ]}
            />
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی شماره، شرح یا طرف حساب…"
              className="w-[260px]"
            />
            {unallocated > 0 && <Badge tone="warning">{formatMoney(unallocated)} بدون تخصیص</Badge>}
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
          minWidth="min-w-[1120px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              {q
                ? "سندی با این عبارت پیدا نشد."
                : direction === "in"
                  ? "تراکنش ورودی ثبت نشده است."
                  : "تراکنش خروجی ثبت نشده است."}
            </p>
          }
        />
      </ListCard>
    </>
  );
}
