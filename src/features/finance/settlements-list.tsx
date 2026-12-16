"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Settlement, SettlementStatus } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchInput,
  Select,
  type Column,
} from "@/components/ui";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { SettlementStatusBadge, SETTLEMENT_STATUS, optionsOf } from "@/features/shared/status";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { settlementTotals } from "@/lib/finance/calculations";
import { financeApi } from "./api";

/** Specialist settlements: entitlements, payments and outstanding payables. */
export function SettlementsList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<SettlementStatus | "">("");
  const { data, isLoading, error, refetch } = useQuery(`settlements:list:${q}:${status}`, () =>
    financeApi.settlements({ q, status }),
  );

  const rows = useMemo(() => {
    const items = data?.items ?? [];
    const term = q.trim();
    if (!term) return items;
    return items.filter((settlement) =>
      `${settlement.number} ${settlement.specialistName}`.includes(term),
    );
  }, [data, q]);

  const payable = rows
    .filter((settlement) => settlement.status !== "cancelled")
    .reduce((sum, settlement) => sum + settlementTotals(settlement).balance, 0);

  const columns: Column<Settlement>[] = [
    {
      id: "number",
      header: "شماره",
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
      id: "specialist",
      header: "متخصص",
      cell: (row) => <span className="font-medium text-fg">{row.specialistName}</span>,
    },
    {
      id: "period",
      header: "دوره",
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
      id: "revenue",
      header: "درآمد خدمات",
      align: "end",
      cell: (row) => <MoneyCell value={row.totalRevenue} unit />,
    },
    {
      id: "entitlement",
      header: "سهم متخصص",
      align: "end",
      cell: (row) => <MoneyCell value={row.totalEntitlement} unit />,
    },
    {
      id: "paid",
      header: "پرداخت‌شده",
      align: "end",
      cell: (row) => <MoneyCell value={row.paid} unit tone="positive" />,
    },
    {
      id: "balance",
      header: "مانده",
      align: "end",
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
    <>
      <PageHeader
        title="تسویه متخصصان"
        description="صورت‌حساب سهم متخصصان از جلسات انجام‌شده و پرداخت‌های انجام‌شده به آن‌ها."
        actions={
          <Button href="/settlements/new" icon="plus">
            ایجاد تسویه
          </Button>
        }
        meta={<Badge tone="warning">بدهی باز: {formatMoney(payable)}</Badge>}
      />

      <ListCard
        title="دفتر تسویه‌ها"
        description={
          data ? `${formatNumber(rows.length)} تسویه · مانده ${formatMoney(payable)}` : undefined
        }
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی شماره یا متخصص…"
              className="w-[220px]"
            />
            <div className="w-[170px]">
              <Select
                aria-label="وضعیت تسویه"
                value={status}
                onChange={(event) => setStatus(event.target.value as SettlementStatus | "")}
                options={optionsOf(SETTLEMENT_STATUS)}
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
          minWidth="min-w-[1180px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              {q || status ? "تسویه‌ای با این فیلتر پیدا نشد." : "هنوز تسویه‌ای ایجاد نشده است."}
            </p>
          }
        />
      </ListCard>
    </>
  );
}
