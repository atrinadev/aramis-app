"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Invoice, InvoiceStatus } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { useSession } from "@/lib/providers/session-provider";
import {
  Button,
  DataTable,
  PageHeader,
  SearchInput,
  Select,
  useConfirm,
  type Column,
} from "@/components/ui";
import { DateCell, MoneyCell, PersonCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { InvoiceStatusBadge, INVOICE_STATUS, optionsOf } from "@/features/shared/status";
import { formatMoney, formatNumber, toLatinDigits } from "@/lib/format/numbers";
import { toast } from "@/lib/toast-store";
import { financeApi } from "./api";

/** Invoice register with explicit balances and non-destructive cancellation. */
export function InvoicesList() {
  const confirm = useConfirm();
  const { session } = useSession();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<InvoiceStatus | "">("");
  const { data, isLoading, error, refetch } = useQuery(`invoices:list:${q}:${status}`, () =>
    financeApi.invoices({ q, status }),
  );
  const cancel = useMutation(
    (id: string) =>
      financeApi.cancelInvoice(id, "لغو از فهرست فاکتورها", session?.user.name ?? "کاربر سیستم"),
    {
      invalidate: ["invoices", "transactions", "appointments", "finance"],
      onSuccess: () => toast.success("فاکتور لغو شد و سابقه آن حفظ شد."),
      onError: (err) => toast.error("لغو فاکتور ناموفق بود.", err.message),
    },
  );

  const rows = useMemo(() => {
    const items = data?.items ?? [];
    const term = toLatinDigits(q.trim());
    if (!term) return items;
    return items.filter((invoice) =>
      toLatinDigits(`${invoice.number} ${invoice.patientName}`).includes(term),
    );
  }, [data, q]);

  const outstanding = rows
    .filter((invoice) => invoice.status !== "cancelled")
    .reduce((sum, invoice) => sum + Math.max(0, invoice.total - invoice.paid), 0);

  const columns: Column<Invoice>[] = [
    {
      id: "number",
      header: "شماره",
      cell: (row) => (
        <Link
          href={`/invoices/${row.id}`}
          className="font-semibold text-brand hover:underline tabular"
        >
          {row.number}
        </Link>
      ),
    },
    {
      id: "patient",
      header: "مراجع",
      cell: (row) => <PersonCell name={row.patientName} avatar={false} />,
    },
    { id: "date", header: "صدور", cell: (row) => <DateCell value={row.issuedAt} /> },
    {
      id: "due",
      header: "سررسید",
      cell: (row) =>
        row.dueDate ? <DateCell value={row.dueDate} /> : <span className="text-mute">—</span>,
    },
    {
      id: "sessions",
      header: "جلسات",
      cell: (row) => <span className="tabular">{formatNumber(row.sessions)}</span>,
    },
    {
      id: "total",
      header: "مبلغ نهایی",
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
        const remaining = Math.max(0, row.total - row.paid);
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
      header: "عملیات",
      align: "end",
      cell: (row) => (
        <div className="flex items-center justify-end gap-2">
          <Link href={`/invoices/${row.id}`} className="font-medium text-brand hover:underline">
            مشاهده
          </Link>
          {row.status !== "cancelled" && (
            <>
              <Link
                href={`/invoices/${row.id}/edit`}
                className="font-medium text-fg2 hover:text-fg"
              >
                ویرایش
              </Link>
              <button
                type="button"
                className="font-medium text-bad hover:underline"
                onClick={async () => {
                  const ok = await confirm({
                    title: `لغو فاکتور ${row.number}`,
                    description: "فاکتور لغو می‌شود اما جلسات، پرداخت‌ها و تاریخچه آن حفظ می‌شوند.",
                    confirmLabel: "لغو فاکتور",
                    tone: "danger",
                  });
                  if (ok) void cancel.run(row.id);
                }}
              >
                لغو
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="فاکتورها"
        description="فاکتورهای صادرشده، تخفیف‌ها، پرداخت‌های تخصیص‌یافته و مانده هر فاکتور."
        actions={
          <Button href="/invoices/new" icon="plus">
            صدور فاکتور
          </Button>
        }
      />

      <ListCard
        title="دفتر فاکتورها"
        description={
          data
            ? `${formatNumber(rows.length)} فاکتور · مانده ${formatMoney(outstanding)}`
            : undefined
        }
        toolbar={
          <>
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="جستجوی شماره یا مراجع…"
              className="w-[220px]"
            />
            <div className="w-[150px]">
              <Select
                aria-label="وضعیت فاکتور"
                value={status}
                onChange={(event) => setStatus(event.target.value as InvoiceStatus | "")}
                options={optionsOf(INVOICE_STATUS)}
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
          minWidth="min-w-[1120px]"
          empty={
            <p className="py-12 text-center text-[13px] text-mute">
              {q || status ? "فاکتوری با این فیلتر پیدا نشد." : "هنوز فاکتوری صادر نشده است."}
            </p>
          }
        />
      </ListCard>
    </>
  );
}
