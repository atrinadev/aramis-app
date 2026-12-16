"use client";

import Link from "next/link";
import { useQuery } from "@/lib/hooks/use-query";
import {
  Badge,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  PageHeader,
  Skeleton,
  type Column,
} from "@/components/ui";
import { MoneyCell } from "@/features/shared/cells";
import { DetailGrid } from "@/features/shared/form-page";
import { TransactionDirectionBadge, TransactionMethodBadge } from "@/features/shared/status";
import { formatDate, formatDateTime } from "@/lib/format/dates";
import { formatMoney } from "@/lib/format/numbers";
import type { TransactionAllocation } from "@/lib/api/types";
import { transactionUnallocated } from "@/lib/finance/calculations";
import { financeApi } from "./api";
import { AuditTimeline } from "./invoice-view";

/** Read-only receipt for a single transaction with its explicit allocations. */
export function TransactionView({ id, backHref }: { id: string; backHref: string }) {
  const transaction = useQuery(`transactions:detail:${id}`, () => financeApi.transaction(id));
  const audit = useQuery(`finance:audit:transaction:${id}`, () =>
    financeApi.audit({ documentType: "transaction", documentId: id }),
  );

  if (transaction.error && !transaction.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات تراکنش ناموفق بود."
        description={transaction.error.message}
        onRetry={transaction.refetch}
      />
    );
  }

  if (transaction.isLoading && !transaction.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  if (!transaction.data) return null;
  const data = transaction.data;
  const unallocated = transactionUnallocated(data);

  const columns: Column<TransactionAllocation>[] = [
    {
      id: "document",
      header: "سند مالی",
      cell: (row) => (
        <Link
          href={
            row.documentType === "invoice"
              ? `/invoices/${row.documentId}`
              : `/settlements/${row.documentId}`
          }
          className="font-medium text-brand hover:underline tabular"
        >
          {row.documentNumber}
        </Link>
      ),
    },
    {
      id: "type",
      header: "نوع سند",
      cell: (row) => (
        <Badge tone={row.documentType === "invoice" ? "brand" : "violet"}>
          {row.documentType === "invoice" ? "فاکتور مراجع" : "تسویه متخصص"}
        </Badge>
      ),
    },
    {
      id: "amount",
      header: "مبلغ تخصیص",
      align: "end",
      cell: (row) => <MoneyCell value={row.amount} unit />,
    },
  ];

  return (
    <>
      <PageHeader
        title={`تراکنش ${data.number}`}
        description="مشخصات کامل جابه‌جایی پول و اسناد مالی مرتبط"
        breadcrumb={[{ label: "اسناد مالی", href: backHref }, { label: data.number }]}
        actions={
          <Link
            href={backHref}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-card px-4 text-[13px] font-medium text-fg2 transition hover:border-brand/40 hover:text-brand"
          >
            بازگشت
          </Link>
        }
      />

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-4">
          <span
            className={
              data.direction === "in"
                ? "flex size-12 items-center justify-center rounded-xl bg-ok-soft text-ok"
                : "flex size-12 items-center justify-center rounded-xl bg-bad-soft text-bad"
            }
          >
            <span className="text-lg font-bold">{data.direction === "in" ? "↓" : "↑"}</span>
          </span>
          <div>
            <p className="text-[13px] text-mute">{data.title}</p>
            <p className="mt-1 text-[26px] font-bold leading-8 text-fg tabular">
              <MoneyCell
                value={data.amount}
                tone={data.direction === "in" ? "positive" : "negative"}
                unit
              />
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TransactionDirectionBadge direction={data.direction} />
          <TransactionMethodBadge method={data.method} />
          <Badge tone={unallocated === 0 ? "success" : "warning"}>
            {unallocated === 0 ? "کاملاً تخصیص‌یافته" : `${formatMoney(unallocated)} بدون تخصیص`}
          </Badge>
        </div>
      </Card>

      <Card>
        <CardHeader title="مشخصات تراکنش" description="اطلاعات ثبت‌شده در سامانه" />
        <div className="px-5 pb-5">
          <DetailGrid
            columns={3}
            items={[
              { label: "شماره تراکنش", value: <span className="tabular">{data.number}</span> },
              { label: "تاریخ و ساعت", value: formatDateTime(data.occurredAt) },
              { label: "ثبت در سامانه", value: formatDate(data.createdAt) },
              {
                label: data.direction === "in" ? "پرداخت‌کننده" : "دریافت‌کننده",
                value: data.counterpartyName ?? data.patientName ?? data.specialistName ?? "—",
              },
              { label: "روش پرداخت", value: <TransactionMethodBadge method={data.method} /> },
              { label: "ثبت‌کننده", value: data.createdBy ?? "—" },
            ]}
          />
          {data.notes && (
            <p className="mt-4 rounded-lg border border-line bg-field/40 px-4 py-3 text-[12.5px] leading-6 text-fg2">
              {data.notes}
            </p>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="تخصیص‌های تراکنش"
          description="هر ردیف نشان می‌دهد چه مبلغی از این تراکنش به کدام سند مالی اختصاص یافته است."
        />
        <DataTable
          columns={columns}
          rows={data.allocations}
          getRowKey={(row) => row.id}
          minWidth="min-w-[560px]"
          empty={
            <p className="py-10 text-center text-[13px] text-mute">
              این تراکنش به هیچ سندی تخصیص نیافته است.
            </p>
          }
        />
      </Card>

      <Card>
        <CardHeader title="تاریخچه تغییرات" description="ثبت تراکنش و تخصیص‌های انجام‌شده" />
        <AuditTimeline
          entries={audit.data?.items ?? []}
          isLoading={audit.isLoading}
          error={audit.error}
          onRetry={audit.refetch}
        />
      </Card>
    </>
  );
}
