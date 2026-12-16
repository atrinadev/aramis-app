"use client";

import type { Invoice } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, Card, DataTable, PageHeader, type Column } from "@/components/ui";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import { InvoiceStatusBadge } from "@/features/shared/status";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { StatCard } from "@/features/shared/stat-card";
import { financeApi } from "@/features/finance/api";

/** Read-only invoices and payments for the signed-in patient. */
export function PortalInvoices() {
  const { session } = useSession();
  const patientId = session?.patientId;
  const { data, isLoading, error, refetch } = useQuery(
    `portal:invoices:list:${patientId}`,
    () => financeApi.invoices({ patientId }),
    { enabled: Boolean(patientId) },
  );

  const rows = data?.items ?? [];
  const total = rows.reduce((sum, invoice) => sum + invoice.total, 0);
  const paid = rows.reduce((sum, invoice) => sum + invoice.paid, 0);
  const outstanding = Math.max(0, total - paid);

  const columns: Column<Invoice>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) => <span className="font-semibold text-fg tabular">{row.number}</span>,
    },
    { id: "date", header: "تاریخ صدور", cell: (row) => <DateCell value={row.issuedAt} /> },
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
      header: "پرداخت‌شده",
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
  ];

  return (
    <>
      <PageHeader
        title="صورتحساب‌ها"
        description="فاکتورها و پرداخت‌های شما؛ برای تسویه با پذیرش کلینیک هماهنگ کنید."
        meta={<Badge tone="neutral">{formatNumber(rows.length)} فاکتور</Badge>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="مبلغ کل"
          value={formatMoney(total, { unit: false })}
          hint="تومان"
          icon="file"
          loading={isLoading && !data}
        />
        <StatCard
          label="پرداخت‌شده"
          value={formatMoney(paid, { unit: false })}
          hint="تومان"
          icon="wallet"
          tone="success"
          loading={isLoading && !data}
        />
        <StatCard
          label="مانده قابل پرداخت"
          value={formatMoney(outstanding, { unit: false })}
          hint="تومان"
          icon="receipt"
          tone={outstanding > 0 ? "warning" : "success"}
          loading={isLoading && !data}
        />
      </div>

      <Card className="overflow-hidden">
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.id}
          isLoading={isLoading}
          error={error}
          onRetry={refetch}
          minWidth="min-w-[900px]"
          maxHeight="max-h-[600px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              هنوز فاکتوری برای شما صادر نشده است.
            </p>
          }
        />
      </Card>
    </>
  );
}
