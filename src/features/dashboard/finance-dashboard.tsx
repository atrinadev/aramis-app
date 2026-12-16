"use client";

import Link from "next/link";
import type { Invoice, Settlement, Transaction } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useSession } from "@/lib/providers/session-provider";
import { Badge, Card, CardHeader, DataTable, PageHeader, type Column } from "@/components/ui";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import {
  InvoiceStatusBadge,
  SettlementStatusBadge,
  TransactionMethodBadge,
} from "@/features/shared/status";
import { isSameDay } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { invoiceBalance, settlementTotals } from "@/lib/finance/calculations";
import { StatCard } from "@/features/shared/stat-card";
import { financeApi } from "@/features/finance/api";
import { QuickActionsCard } from "./components/quick-actions-card";

/** Accountant dashboard: cash flow, receivables, payables and open documents. */
export function FinanceDashboard() {
  const { session } = useSession();
  const incoming = useQuery("finance:dashboard:in", () =>
    financeApi.transactions({ direction: "in" }),
  );
  const outgoing = useQuery("finance:dashboard:out", () =>
    financeApi.transactions({ direction: "out" }),
  );
  const invoices = useQuery("finance:dashboard:invoices", () => financeApi.invoices());
  const settlements = useQuery("finance:dashboard:settlements", () => financeApi.settlements());

  const todayIn = (incoming.data?.items ?? [])
    .filter((transaction) => isSameDay(transaction.occurredAt, new Date()))
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const todayOut = (outgoing.data?.items ?? [])
    .filter((transaction) => isSameDay(transaction.occurredAt, new Date()))
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  const invoiceRows = invoices.data?.items ?? [];
  const settlementRows = settlements.data?.items ?? [];
  const receivables = invoiceRows
    .filter((invoice) => invoice.status !== "cancelled")
    .reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);
  const payables = settlementRows
    .filter((settlement) => settlement.status !== "cancelled")
    .reduce((sum, settlement) => sum + settlementTotals(settlement).balance, 0);
  const openInvoices = invoiceRows
    .filter((invoice) => invoice.status === "unpaid" || invoice.status === "partial")
    .slice(0, 5);
  const pendingSettlements = settlementRows
    .filter(
      (settlement) =>
        settlement.status === "pending" ||
        settlement.status === "approved" ||
        settlement.status === "partial",
    )
    .slice(0, 5);
  const recentTransactions = [...(incoming.data?.items ?? []), ...(outgoing.data?.items ?? [])]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, 6);

  const transactionColumns: Column<Transaction>[] = [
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
      cell: (row) => <span className="text-fg2">{row.title}</span>,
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
      cell: (row) => (
        <MoneyCell
          value={row.amount}
          unit
          tone={row.direction === "in" ? "positive" : "negative"}
        />
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="داشبورد مالی"
        description={`${session ? `سلام ${session.user.name}؛ ` : ""}جریان نقدی، مطالبات و بدهی‌های کلینیک`}
        meta={<Badge tone="neutral">امروز</Badge>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="دریافت‌های امروز"
          value={formatMoney(todayIn, { unit: false })}
          hint="تومان"
          icon="wallet"
          tone="success"
          loading={incoming.isLoading && !incoming.data}
        />
        <StatCard
          label="پرداخت‌های امروز"
          value={formatMoney(todayOut, { unit: false })}
          hint="تومان"
          icon="receipt"
          tone="warning"
          loading={outgoing.isLoading && !outgoing.data}
        />
        <StatCard
          label="مطالبات از مراجعان"
          value={formatMoney(receivables, { unit: false })}
          hint="تومان مانده فاکتورها"
          icon="file"
          tone="danger"
          loading={invoices.isLoading && !invoices.data}
        />
        <StatCard
          label="بدهی به متخصصان"
          value={formatMoney(payables, { unit: false })}
          hint="تومان مانده تسویه‌ها"
          icon="steth"
          tone="violet"
          loading={settlements.isLoading && !settlements.data}
        />
      </div>

      <QuickActionsCard />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader
            title="فاکتورهای نیازمند پیگیری"
            description="فاکتورهای پرداخت‌نشده یا با مانده"
            action={<Badge tone="warning">{formatNumber(openInvoices.length)} مورد</Badge>}
          />
          <div className="flex flex-col gap-2 px-4 pb-4">
            {openInvoices.map((invoice) => (
              <InvoiceRow key={invoice.id} invoice={invoice} />
            ))}
            {openInvoices.length === 0 && (
              <p className="py-8 text-center text-[13px] text-mute">فاکتور بازی وجود ندارد.</p>
            )}
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="تسویه‌های در جریان"
            description="تسویه‌های در انتظار تأیید یا پرداخت"
            action={<Badge tone="neutral">{formatNumber(pendingSettlements.length)} مورد</Badge>}
          />
          <div className="flex flex-col gap-2 px-4 pb-4">
            {pendingSettlements.map((settlement) => (
              <SettlementRow key={settlement.id} settlement={settlement} />
            ))}
            {pendingSettlements.length === 0 && (
              <p className="py-8 text-center text-[13px] text-mute">تسویه بازی وجود ندارد.</p>
            )}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="آخرین تراکنش‌ها" description="دریافت‌ها و پرداخت‌های اخیر" />
        <DataTable
          columns={transactionColumns}
          rows={recentTransactions}
          getRowKey={(row) => row.id}
          isLoading={
            (incoming.isLoading && !incoming.data) || (outgoing.isLoading && !outgoing.data)
          }
          minWidth="min-w-[760px]"
          maxHeight="max-h-[360px]"
          empty={<p className="py-10 text-center text-[13px] text-mute">تراکنشی ثبت نشده است.</p>}
        />
      </Card>
    </>
  );
}

function InvoiceRow({ invoice }: { invoice: Invoice }) {
  return (
    <Link
      href={`/invoices/${invoice.id}`}
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3.5 py-2.5 transition hover:border-brand/35 hover:bg-field/40"
    >
      <div className="flex min-w-0 flex-col">
        <span className="text-[12.5px] font-semibold text-fg tabular">فاکتور {invoice.number}</span>
        <span className="text-[11px] text-mute">{invoice.patientName}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-[12px] text-bad tabular">{formatMoney(invoiceBalance(invoice))}</span>
        <InvoiceStatusBadge status={invoice.status} />
      </div>
    </Link>
  );
}

function SettlementRow({ settlement }: { settlement: Settlement }) {
  return (
    <Link
      href={`/settlements/${settlement.id}`}
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3.5 py-2.5 transition hover:border-brand/35 hover:bg-field/40"
    >
      <div className="flex min-w-0 flex-col">
        <span className="text-[12.5px] font-semibold text-fg tabular">{settlement.number}</span>
        <span className="text-[11px] text-mute">{settlement.specialistName}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-[12px] text-warn tabular">
          {formatMoney(settlementTotals(settlement).balance)}
        </span>
        <SettlementStatusBadge status={settlement.status} />
      </div>
    </Link>
  );
}
