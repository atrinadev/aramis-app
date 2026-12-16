"use client";

import Link from "next/link";
import type { Settlement } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, Card, DataTable, PageHeader, type Column } from "@/components/ui";
import { MoneyCell } from "@/features/shared/cells";
import { SettlementStatusBadge } from "@/features/shared/status";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { settlementTotals } from "@/lib/finance/calculations";
import { StatCard } from "@/features/shared/stat-card";
import { financeApi } from "@/features/finance/api";

/** Personal earnings and settlement history for the signed-in doctor. */
export function DoctorFinance() {
  const { session } = useSession();
  const specialistId = session?.specialistId;
  const settlements = useQuery(
    `doctor:settlements:${specialistId}`,
    () => financeApi.settlements({ specialistId }),
    { enabled: Boolean(specialistId) },
  );

  const rows = settlements.data?.items ?? [];
  const totalEntitlement = rows
    .filter((row) => row.status !== "cancelled")
    .reduce((sum, row) => sum + row.totalEntitlement, 0);
  const paid = rows
    .filter((row) => row.status !== "cancelled")
    .reduce((sum, row) => sum + row.paid, 0);
  const balance = Math.max(0, totalEntitlement - paid);
  const sessionsCount = rows.reduce((sum, row) => sum + row.lines.length, 0);

  const columns: Column<Settlement>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) => (
        <Link
          href={`/doctor/finance/${row.id}`}
          className="font-semibold text-brand hover:underline tabular"
        >
          {row.number}
        </Link>
      ),
    },
    {
      id: "period",
      header: "دوره",
      cell: (row) => (
        <span className="whitespace-nowrap text-[11.5px] text-fg2">
          {formatDateValue(row.periodStart)} — {formatDateValue(row.periodEnd)}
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
      header: "سهم من",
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
        const value = settlementTotals(row).balance;
        return value > 0 ? (
          <MoneyCell value={value} unit tone="negative" />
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
  ];

  return (
    <>
      <PageHeader
        title="درآمد و تسویه من"
        description="سهم شما از جلسات انجام‌شده، پرداخت‌های دریافتی و مانده قابل پرداخت."
        meta={<Badge tone="neutral">{formatNumber(rows.length)} تسویه</Badge>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="جمع سهم من"
          value={formatMoney(totalEntitlement, { unit: false })}
          hint="تومان"
          icon="wallet"
          tone="brand"
          loading={settlements.isLoading && !settlements.data}
        />
        <StatCard
          label="پرداخت‌شده"
          value={formatMoney(paid, { unit: false })}
          hint="تومان"
          icon="receipt"
          tone="success"
          loading={settlements.isLoading && !settlements.data}
        />
        <StatCard
          label="مانده قابل پرداخت"
          value={formatMoney(balance, { unit: false })}
          hint="تومان"
          icon="info"
          tone={balance > 0 ? "warning" : "success"}
          loading={settlements.isLoading && !settlements.data}
        />
        <StatCard
          label="جلسات تسویه‌شده"
          value={formatNumber(sessionsCount)}
          hint="جلسه"
          icon="calendar"
          tone="violet"
          loading={settlements.isLoading && !settlements.data}
        />
      </div>

      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.id}
          isLoading={settlements.isLoading}
          error={settlements.error}
          onRetry={settlements.refetch}
          minWidth="min-w-[920px]"
          maxHeight="max-h-[640px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              هنوز تسویه‌ای برای شما ثبت نشده است.
            </p>
          }
        />
      </Card>
    </>
  );
}

const formatDateValue = (value: string) => formatDate(value);
