"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Invoice, InvoiceStatus } from "@/lib/api/types";
import { useQuery } from "@/lib/hooks/use-query";
import { useMutation } from "@/lib/hooks/use-mutation";
import { useSession } from "@/lib/providers/session-provider";
import { DataTable, SearchInput, Select, useConfirm, type Column } from "@/components/ui";
import { DateCell, MoneyCell, PersonCell } from "@/features/shared/cells";
import { ListCard } from "@/features/shared/list-card";
import { TablePagination } from "@/features/shared/table-pagination";
import { DateRangeFilter } from "@/features/shared/date-range-filter";
import { useTablePaging } from "@/features/shared/use-table-paging";
import { InvoiceStatusBadge, INVOICE_STATUS, optionsOf } from "@/features/shared/status";
import { isInDateRange } from "@/lib/format/dates";
import { formatMoney, formatNumber, toLatinDigits } from "@/lib/format/numbers";
import { invoiceBalance } from "@/lib/finance/calculations";
import { toast } from "@/lib/toast-store";
import { financeApi } from "./api";

/** Invoices tab with its own search, status/date filters, sorting and pager. */
export function InvoicesPanel() {
  const confirm = useConfirm();
  const { session } = useSession();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<InvoiceStatus | "">("");
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery("invoices:list:panel", () =>
    financeApi.invoices(),
  );
  const cancel = useMutation(
    (id: string) =>
      financeApi.cancelInvoice(id, "لغو از دفتر فاکتورها", session?.user.name ?? "کاربر سیستم"),
    {
      invalidate: ["invoices", "transactions", "appointments", "finance"],
      onSuccess: () => toast.success("فاکتور لغو شد و سابقه آن حفظ شد."),
      onError: (err) => toast.error("لغو فاکتور ناموفق بود.", err.message),
    },
  );

  const filtered = useMemo(() => {
    const term = toLatinDigits(q.trim());
    return (data?.items ?? []).filter((invoice) => {
      if (status && invoice.status !== status) return false;
      if (!isInDateRange(invoice.issuedAt, from, to)) return false;
      if (!term) return true;
      return toLatinDigits(`${invoice.number} ${invoice.patientName}`).includes(term);
    });
  }, [data, q, status, from, to]);

  const paging = useTablePaging<Invoice>(filtered, {
    initialSort: { id: "issuedAt", direction: "desc" },
    sorters: {
      number: (row) => Number(toLatinDigits(row.number).replace(/\D/g, "")) || 0,
      patientName: (row) => row.patientName,
      issuedAt: (row) => row.issuedAt,
      total: (row) => row.total,
      paid: (row) => row.paid,
      balance: (row) => invoiceBalance(row),
    },
  });

  const outstanding = filtered
    .filter((invoice) => invoice.status !== "cancelled")
    .reduce((sum, invoice) => sum + invoiceBalance(invoice), 0);

  const columns: Column<Invoice>[] = [
    {
      id: "number",
      header: "شماره",
      sortable: true,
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
      id: "patientName",
      header: "مراجع",
      sortable: true,
      cell: (row) => <PersonCell name={row.patientName} avatar={false} />,
    },
    {
      id: "issuedAt",
      header: "تاریخ صدور",
      sortable: true,
      cell: (row) => <DateCell value={row.issuedAt} />,
    },
    {
      id: "dueDate",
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
      sortable: true,
      cell: (row) => <MoneyCell value={row.total} unit />,
    },
    {
      id: "paid",
      header: "پرداخت‌شده",
      align: "end",
      sortable: true,
      cell: (row) => <MoneyCell value={row.paid} unit tone="positive" />,
    },
    {
      id: "balance",
      header: "مانده",
      align: "end",
      sortable: true,
      cell: (row) => {
        const balance = invoiceBalance(row);
        return balance > 0 ? (
          <MoneyCell value={balance} unit tone="negative" />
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
        <div className="flex items-center justify-end gap-2 whitespace-nowrap">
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
    <ListCard
      title="دفتر فاکتورها"
      description={
        data
          ? `${formatNumber(filtered.length)} فاکتور · مانده ${formatMoney(outstanding)}`
          : undefined
      }
      toolbar={
        <>
          <SearchInput
            value={q}
            onChange={(value) => {
              setQ(value);
              paging.setPage(1);
            }}
            placeholder="جستجوی شماره یا مراجع…"
            className="w-[200px]"
          />
          <div className="w-[140px]">
            <Select
              aria-label="وضعیت فاکتور"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as InvoiceStatus | "");
                paging.setPage(1);
              }}
              options={optionsOf(INVOICE_STATUS)}
              placeholder="همه وضعیت‌ها"
            />
          </div>
          <DateRangeFilter
            from={from}
            to={to}
            onChange={(nextFrom, nextTo) => {
              setFrom(nextFrom);
              setTo(nextTo);
              paging.setPage(1);
            }}
          />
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
            {q || status || from || to
              ? "فاکتوری با این فیلترها پیدا نشد."
              : "هنوز فاکتوری صادر نشده است."}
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
