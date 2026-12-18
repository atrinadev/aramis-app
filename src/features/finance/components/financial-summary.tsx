"use client";

import Link from "next/link";
import type { Invoice, Settlement, Transaction } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Button,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  Skeleton,
  type Column,
} from "@/components/ui";
import { MiniKpi } from "@/features/dashboard/components/kpi-card";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import {
  InvoiceStatusBadge,
  SettlementStatusBadge,
  TransactionDirectionBadge,
  TransactionMethodBadge,
} from "@/features/shared/status";
import { formatNumber } from "@/lib/format/numbers";
import { settlementTotals } from "@/lib/finance/calculations";
import { financeApi } from "../api";

/**
 * Financial tab shared by the patient and specialist panels. Only the base
 * path changes, so both panels stay in sync by construction.
 */
export function FinancialSummaryPanel({
  scope,
  id,
  basePath,
  createHref,
  invoiceCreateHref,
  settlementCreateHref,
}: {
  scope: "patient" | "specialist";
  id: string;
  /** e.g. `/patients/p1` */
  basePath: string;
  createHref: string;
  invoiceCreateHref?: string;
  settlementCreateHref?: string;
}) {
  const { data, isLoading, error, refetch } = useQuery(`finance:summary:${scope}:${id}`, () =>
    financeApi.summary(scope, id),
  );

  if (error && !data)
    return (
      <ErrorState
        message="دریافت اطلاعات مالی ناموفق بود."
        description={error.message}
        onRetry={refetch}
      />
    );

  if (isLoading && !data) {
    return (
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-[92px] w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const transactions = data?.transactions ?? [];
  const invoices = data?.invoices ?? [];
  const settlements = data?.settlements ?? [];

  const transactionColumns: Column<Transaction>[] = [
    { id: "date", header: "تاریخ", cell: (row) => <DateCell value={row.occurredAt} /> },
    {
      id: "title",
      header: "شرح",
      cell: (row) => <span className="font-medium text-fg">{row.title}</span>,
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
    { id: "method", header: "روش", cell: (row) => <TransactionMethodBadge method={row.method} /> },
    {
      id: "direction",
      header: "نوع",
      cell: (row) => <TransactionDirectionBadge direction={row.direction} />,
    },
    {
      id: "invoice",
      header: "فاکتور",
      cell: (row) => <span className="text-mute tabular">{row.invoiceNumber ?? "—"}</span>,
    },
    {
      id: "actions",
      header: "اقدامات",
      align: "end",
      cell: (row) => (
        <Link
          href={`${basePath}/financial/transaction/${row.id}`}
          className="font-medium text-brand hover:underline"
        >
          مشاهده
        </Link>
      ),
    },
  ];

  const invoiceColumns: Column<Invoice>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) => <span className="font-medium text-fg tabular">{row.number}</span>,
    },
    { id: "date", header: "تاریخ", cell: (row) => <DateCell value={row.issuedAt} /> },
    {
      id: "sessions",
      header: "جلسات",
      cell: (row) => <span className="tabular">{formatNumber(row.sessions)}</span>,
    },
    {
      id: "total",
      header: "مبلغ کل",
      align: "end",
      cell: (row) => <MoneyCell value={row.total} unit />,
    },
    {
      id: "paid",
      header: "پرداخت شده",
      align: "end",
      cell: (row) => <MoneyCell value={row.paid} unit tone="positive" />,
    },
    {
      id: "remaining",
      header: "مانده",
      align: "end",
      cell: (row) => {
        const remaining = row.total - row.paid;
        return remaining > 0 ? (
          <MoneyCell value={remaining} unit tone="negative" />
        ) : (
          <span className="text-ok">تسویه شد</span>
        );
      },
    },
    { id: "status", header: "وضعیت", cell: (row) => <InvoiceStatusBadge status={row.status} /> },
    {
      id: "actions",
      header: "اقدامات",
      align: "end",
      cell: (row) => (
        <Link
          href={`${basePath}/financial/invoice/${row.id}`}
          className="font-medium text-brand hover:underline"
        >
          مشاهده
        </Link>
      ),
    },
  ];

  const settlementColumns: Column<Settlement>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) => (
        <Link
          href={`/settlements/${row.id}`}
          className="font-medium text-brand hover:underline tabular"
        >
          {row.number}
        </Link>
      ),
    },
    { id: "period", header: "پایان دوره", cell: (row) => <DateCell value={row.periodEnd} /> },
    {
      id: "sessions",
      header: "جلسات",
      cell: (row) => <span className="tabular">{formatNumber(row.lines.length)}</span>,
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
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(data?.kpis ?? []).map((kpi) => (
          <MiniKpi key={kpi.id} kpi={kpi} />
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="تراکنش‌ها"
          description="دریافت‌ها و پرداخت‌های مرتبط"
          action={
            <Button href={createHref} variant="outline" size="sm" icon="plus">
              ایجاد تراکنش
            </Button>
          }
        />
        <DataTable
          columns={transactionColumns}
          rows={transactions}
          getRowKey={(row) => row.id}
          maxHeight="max-h-[340px]"
          minWidth="min-w-[820px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">تراکنشی ثبت نشده است.</p>}
        />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title={scope === "specialist" ? "تسویه‌های متخصص" : "فاکتورها"}
          description={
            scope === "specialist"
              ? "صورت‌حساب سهم متخصص و وضعیت پرداخت"
              : "فاکتورهای صادرشده و وضعیت تسویه"
          }
          action={
            scope === "patient" && invoiceCreateHref ? (
              <Button href={invoiceCreateHref} variant="outline" size="sm" icon="plus">
                صدور فاکتور
              </Button>
            ) : scope === "specialist" ? (
              <Button
                href={settlementCreateHref ?? "/settlements/new"}
                variant="outline"
                size="sm"
                icon="plus"
              >
                ایجاد تسویه
              </Button>
            ) : undefined
          }
        />
        {scope === "specialist" ? (
          <DataTable
            columns={settlementColumns}
            rows={settlements}
            getRowKey={(row) => row.id}
            maxHeight="max-h-[340px]"
            minWidth="min-w-[920px]"
            empty={
              <p className="py-10 text-center text-[13px] text-mute">
                تسویه‌ای برای این متخصص ثبت نشده است.
              </p>
            }
          />
        ) : (
          <DataTable
            columns={invoiceColumns}
            rows={invoices}
            getRowKey={(row) => row.id}
            maxHeight="max-h-[340px]"
            minWidth="min-w-[920px]"
            empty={
              <p className="py-10 text-center text-[13px] text-mute">
                فاکتوری برای این مراجع صادر نشده است.
              </p>
            }
          />
        )}
      </Card>
    </div>
  );
}
