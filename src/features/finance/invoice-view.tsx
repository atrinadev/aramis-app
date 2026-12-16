"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { FinancialAuditEntry, Invoice, Transaction } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { useSession } from "@/lib/providers/session-provider";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  ErrorState,
  PageHeader,
  ProgressBar,
  Skeleton,
  useConfirm,
  type Column,
} from "@/components/ui";
import { Icon } from "@/components/icons";
import { DateCell, MoneyCell } from "@/features/shared/cells";
import { DetailGrid } from "@/features/shared/form-page";
import { InvoiceStatusBadge, TransactionMethodBadge } from "@/features/shared/status";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";
import { groupSessionsByService } from "@/lib/finance/calculations";
import { toast } from "@/lib/toast-store";
import { financeApi } from "./api";

/** Invoice detail: grouped services, explicit allocations and audit history. */
export function InvoiceView({
  id,
  backHref,
  paymentHref,
}: {
  id: string;
  backHref: string;
  paymentHref?: string;
}) {
  const confirm = useConfirm();
  const { session } = useSession();
  const invoice = useQuery(`invoices:detail:${id}`, () => financeApi.invoice(id));
  const patientId = invoice.data?.patientId;
  const transactions = useQuery(
    `transactions:patient:${patientId ?? "none"}`,
    () => financeApi.transactions({ patientId }),
    { enabled: Boolean(patientId) },
  );
  const audit = useQuery(`finance:audit:invoice:${id}`, () =>
    financeApi.audit({ documentType: "invoice", documentId: id }),
  );
  const cancel = useMutation(
    () => financeApi.cancelInvoice(id, "لغو توسط کاربر", session?.user.name ?? "کاربر سیستم"),
    {
      invalidate: ["invoices", "transactions", "appointments", "finance"],
      onSuccess: () => {
        toast.success("فاکتور لغو شد و سابقه آن حفظ شد.");
        invoice.refetch();
        audit.refetch();
      },
      onError: (error) => toast.error("لغو فاکتور ناموفق بود.", error.message),
    },
  );

  const related = useMemo(() => {
    const rows = transactions.data?.items ?? [];
    return rows
      .map((transaction) => ({
        transaction,
        amount: transaction.allocations
          .filter(
            (allocation) => allocation.documentType === "invoice" && allocation.documentId === id,
          )
          .reduce((sum, allocation) => sum + allocation.amount, 0),
      }))
      .filter((row) => row.amount > 0);
  }, [transactions.data, id]);

  if (invoice.error && !invoice.data) {
    return (
      <ErrorState
        message="دریافت اطلاعات فاکتور ناموفق بود."
        description={invoice.error.message}
        onRetry={invoice.refetch}
      />
    );
  }

  if (invoice.isLoading && !invoice.data) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!invoice.data) return null;
  const data = invoice.data;
  const balance = Math.max(0, data.total - data.paid);
  const paidPct = data.total > 0 ? Math.min(100, (data.paid / data.total) * 100) : 0;
  const groups = groupSessionsByService(
    data.items,
    (line) => line.serviceTitle,
    (line) => line.amount,
  );

  const transactionColumns: Column<{ transaction: Transaction; amount: number }>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) => (
        <Link
          href={`/financial-docs/transaction/${row.transaction.id}`}
          className="font-medium text-brand hover:underline tabular"
        >
          {row.transaction.number}
        </Link>
      ),
    },
    {
      id: "date",
      header: "تاریخ",
      cell: (row) => <DateCell value={row.transaction.occurredAt} />,
    },
    {
      id: "method",
      header: "روش",
      cell: (row) => <TransactionMethodBadge method={row.transaction.method} />,
    },
    {
      id: "allocated",
      header: "تخصیص به این فاکتور",
      align: "end",
      cell: (row) => <MoneyCell value={row.amount} unit tone="positive" />,
    },
    {
      id: "total",
      header: "مبلغ تراکنش",
      align: "end",
      cell: (row) => <MoneyCell value={row.transaction.amount} unit />,
    },
  ];

  return (
    <>
      <PageHeader
        title={`فاکتور ${data.number}`}
        description="جزئیات فاکتور، جلسات گروه‌بندی‌شده، پرداخت‌ها و تاریخچه تغییرات"
        breadcrumb={[{ label: "فاکتورها", href: backHref }, { label: data.number }]}
        meta={<InvoiceStatusBadge status={data.status} />}
        actions={
          <>
            <Button href={backHref} variant="outline" icon="right">
              بازگشت
            </Button>
            {data.status !== "cancelled" && (
              <>
                <Button href={`/invoices/${data.id}/edit`} variant="outline" icon="pencil">
                  ویرایش
                </Button>
                <Button
                  variant="danger"
                  icon="trash"
                  loading={cancel.isPending}
                  onClick={async () => {
                    const ok = await confirm({
                      title: `لغو فاکتور ${data.number}`,
                      description: "فاکتور لغو می‌شود اما جلسات، پرداخت‌ها و تاریخچه آن حذف نمی‌شوند.",
                      confirmLabel: "لغو فاکتور",
                      tone: "danger",
                    });
                    if (ok) void cancel.run();
                  }}
                >
                  لغو فاکتور
                </Button>
              </>
            )}
          </>
        }
      />

      {data.status === "cancelled" && (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-field/50 px-4 py-3 text-[12.5px] text-mute">
          <Icon name="info" size={16} className="text-soft" />
          این فاکتور لغو شده است و قابل ویرایش نیست. سابقه آن برای حسابرسی حفظ شده است.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHeader title="مشخصات فاکتور" description="اطلاعات مراجع و تاریخ‌ها" />
          <div className="px-5 pb-5">
            <DetailGrid
              columns={3}
              items={[
                { label: "شماره فاکتور", value: <span className="tabular">{data.number}</span> },
                { label: "مراجع", value: data.patientName },
                { label: "تعداد جلسات", value: formatNumber(data.sessions) },
                { label: "تاریخ صدور", value: formatDate(data.issuedAt) },
                {
                  label: "سررسید",
                  value: data.dueDate ? formatDate(data.dueDate) : "—",
                },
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

        <Card className="flex flex-col gap-4 p-5">
          <div>
            <p className="text-[12px] text-mute">وضعیت تسویه</p>
            <p className="mt-1 text-[26px] font-bold leading-8 text-fg">
              {formatPercentValue(paidPct)}
            </p>
            <p className="mt-1 text-[12px] text-mute">
              {formatMoney(data.paid)} از {formatMoney(data.total)} پرداخت شده است.
            </p>
          </div>
          <ProgressBar
            value={data.paid}
            max={data.total}
            tone={paidPct >= 100 ? "success" : paidPct > 0 ? "warning" : "danger"}
          />
          <div className="flex items-center justify-between border-t border-line pt-3 text-[13px]">
            <span className="text-mute">جمع خدمات</span>
            <MoneyCell value={data.subtotal} unit />
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-mute">تخفیف</span>
            <MoneyCell value={data.discount} unit tone="negative" />
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium text-fg">مبلغ نهایی</span>
            <MoneyCell value={data.total} unit />
          </div>
          <div className="flex items-center justify-between border-t border-line pt-3 text-[13px]">
            <span className="text-mute">پرداخت‌شده</span>
            <MoneyCell value={data.paid} unit tone="positive" />
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-mute">مانده</span>
            <MoneyCell value={balance} unit tone={balance > 0 ? "negative" : "positive"} />
          </div>
          {balance > 0 && data.status !== "cancelled" && (
            <Button
              href={
                paymentHref ??
                `/financial-docs/new?patientId=${data.patientId}&invoiceId=${data.id}`
              }
              icon="plus"
            >
              ثبت پرداخت
            </Button>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="خدمات و جلسات"
          description="جلسات بر اساس نوع خدمت گروه‌بندی شده‌اند؛ برای دیدن جزئیات هر خدمت آن را باز کنید."
          action={<Badge tone="neutral">{formatNumber(groups.length)} نوع خدمت</Badge>}
        />
        <div className="flex flex-col gap-2 px-4 pb-4">
          {groups.map((group) => (
            <ReadonlyServiceGroup key={group.serviceTitle} group={group} />
          ))}
          {groups.length === 0 && (
            <p className="py-8 text-center text-[13px] text-mute">جلسه‌ای در این فاکتور نیست.</p>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="پرداخت‌های تخصیص‌یافته"
          description="فقط مبالغی که به این فاکتور تخصیص داده شده‌اند نمایش داده می‌شوند."
        />
        <DataTable
          columns={transactionColumns}
          rows={related}
          getRowKey={(row) => row.transaction.id}
          isLoading={transactions.isLoading}
          error={transactions.error}
          onRetry={transactions.refetch}
          minWidth="min-w-[760px]"
          empty={
            <p className="py-10 text-center text-[13px] text-mute">
              پرداختی به این فاکتور تخصیص نیافته است.
            </p>
          }
        />
      </Card>

      <Card>
        <CardHeader
          title="تاریخچه تغییرات"
          description="ایجاد، ویرایش، تخصیص پرداخت و لغو فاکتور"
        />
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

function formatPercentValue(value: number) {
  return `${formatNumber(Math.round(value))}٪`;
}

function ReadonlyServiceGroup({
  group,
}: {
  group: {
    serviceTitle: string;
    count: number;
    amount: number;
    sessions: Invoice["items"];
  };
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-3 bg-field/40 px-3.5 py-3 text-start"
      >
        <Icon name={open ? "up" : "down"} size={16} className="text-soft" />
        <span className="text-[13.5px] font-semibold text-fg">{group.serviceTitle}</span>
        <Badge tone="neutral">{formatNumber(group.count)} جلسه</Badge>
        <span className="ms-auto text-[12.5px] font-medium text-fg tabular">
          {formatMoney(group.amount)}
        </span>
      </button>
      {open && (
        <div className="scrollbar-slim overflow-x-auto border-t border-line">
          <table className="w-full min-w-[680px] text-[12.5px]">
            <thead className="bg-sec text-[11px] text-mute">
              <tr>
                <th className="px-3 py-2 text-start font-medium">تاریخ جلسه</th>
                <th className="px-3 py-2 text-start font-medium">متخصص</th>
                <th className="px-3 py-2 text-start font-medium">خدمت</th>
                <th className="px-3 py-2 text-end font-medium">مبلغ</th>
              </tr>
            </thead>
            <tbody>
              {group.sessions.map((line) => (
                <tr key={line.appointmentId} className="border-t border-line">
                  <td className="px-3 py-2 text-fg2">{formatDate(line.startsAt)}</td>
                  <td className="px-3 py-2 text-fg2">{line.specialistName}</td>
                  <td className="px-3 py-2 text-fg2">{line.serviceTitle}</td>
                  <td className="px-3 py-2 text-end text-fg tabular">
                    {formatMoney(line.amount, { unit: false })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AuditTimeline({
  entries,
  isLoading,
  error,
  onRetry,
}: {
  entries: FinancialAuditEntry[];
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 px-5 pb-5">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="px-5 pb-5">
        <ErrorState
          message="دریافت تاریخچه ناموفق بود."
          description={error.message}
          onRetry={onRetry}
          className="py-6"
        />
      </div>
    );
  }
  if (entries.length === 0) {
    return <p className="px-5 pb-6 text-center text-[13px] text-mute">تاریخچه‌ای ثبت نشده است.</p>;
  }
  return (
    <ol className="flex flex-col gap-3 px-5 pb-5">
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-start gap-3">
          <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
            <Icon name="clock" size={13} />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-[12.5px] text-fg">{entry.description}</p>
            <p className="text-[11px] text-mute">
              {entry.actor} · {formatDate(entry.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
