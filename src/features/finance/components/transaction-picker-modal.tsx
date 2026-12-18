"use client";

import { useEffect, useMemo, useState } from "react";
import type { Transaction } from "@/lib/api/types";
import { Button, Modal, SearchInput, Skeleton, TextInput } from "@/components/ui";
import { DateCell } from "@/features/shared/cells";
import { TransactionMethodBadge } from "@/features/shared/status";
import { formatDate } from "@/lib/format/dates";
import { formatMoney, formatNumber, toLatinDigits } from "@/lib/format/numbers";
import { transactionUnallocated } from "@/lib/finance/calculations";

export interface TransactionAllocationDraft {
  transactionId: string;
  amount: number;
}

/**
 * Searchable picker for allocating existing incoming transactions to an
 * invoice or outgoing transactions to a settlement. Amounts are entered per
 * transaction so partial allocations are explicit.
 */
export function TransactionPickerModal({
  open,
  onClose,
  onConfirm,
  transactions,
  mode,
  maxTotal,
  loading = false,
  error,
  onRetry,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (entries: TransactionAllocationDraft[]) => void;
  transactions: Transaction[];
  mode: "invoice" | "settlement";
  /** Remaining outstanding balance available for new allocations. */
  maxTotal: number;
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDraft({});
    setFormError("");
  }, [open]);

  const filtered = useMemo(() => {
    const term = toLatinDigits(query.trim());
    if (!term) return transactions;
    return transactions.filter((transaction) =>
      toLatinDigits(
        `${transaction.number} ${transaction.title} ${transaction.counterpartyName ?? ""} ${
          transaction.method
        } ${formatDate(transaction.occurredAt)}`,
      ).includes(term),
    );
  }, [transactions, query]);

  const selectedEntries = Object.entries(draft).filter(([id]) =>
    transactions.some((transaction) => transaction.id === id),
  );
  const selectedCount = selectedEntries.length;
  const selectedTotal = selectedEntries.reduce(
    (sum, [, raw]) => sum + (Number(toLatinDigits(raw)) || 0),
    0,
  );

  const toggle = (transaction: Transaction) => {
    setFormError("");
    setDraft((current) => {
      if (transaction.id in current) {
        const next = { ...current };
        delete next[transaction.id];
        return next;
      }
      return { ...current, [transaction.id]: "" };
    });
  };

  const setAmount = (id: string, raw: string) => {
    setFormError("");
    setDraft((current) => ({ ...current, [id]: raw }));
  };

  const confirm = () => {
    if (selectedCount === 0) {
      setFormError("حداقل یک تراکنش را برای تخصیص انتخاب کنید.");
      return;
    }
    const entries: TransactionAllocationDraft[] = [];
    let total = 0;
    for (const [id, raw] of selectedEntries) {
      const transaction = transactions.find((item) => item.id === id);
      if (!transaction) continue;
      const amount = Number(toLatinDigits(raw)) || 0;
      if (amount <= 0) {
        setFormError(`مبلغ تخصیص تراکنش ${transaction.number} را وارد کنید.`);
        return;
      }
      const unallocated = transactionUnallocated(transaction);
      if (amount > unallocated) {
        setFormError(`مبلغ تخصیص تراکنش ${transaction.number} از مانده بدون تخصیص آن بیشتر است.`);
        return;
      }
      total += amount;
      entries.push({ transactionId: id, amount });
    }
    if (total > maxTotal) {
      setFormError(
        `مجموع تخصیص‌ها (${formatMoney(total)}) از مانده سند (${formatMoney(maxTotal)}) بیشتر است.`,
      );
      return;
    }
    onConfirm(entries);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={mode === "invoice" ? "تخصیص تراکنش ورودی به فاکتور" : "تخصیص تراکنش خروجی به تسویه"}
      description={
        mode === "invoice"
          ? "تراکنش‌های ورودی این مراجع با مانده بدون تخصیص را انتخاب کنید و مبلغ تخصیص هرکدام را مشخص کنید."
          : "تراکنش‌های خروجی این متخصص با مانده بدون تخصیص را انتخاب کنید و مبلغ تخصیص هرکدام را مشخص کنید."
      }
      footer={
        <>
          <span className="me-auto text-[12px] text-mute">
            {formatNumber(selectedCount)} تراکنش ·{" "}
            <span className="font-medium text-fg tabular">{formatMoney(selectedTotal)}</span>
          </span>
          <Button variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button onClick={confirm} icon="checkCircle" disabled={loading}>
            ثبت تخصیص‌ها
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="جستجوی شماره، شرح، طرف حساب یا تاریخ…"
          className="w-full"
        />
        <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-field/40 px-3 py-2 text-[11.5px] text-mute">
          <span>مانده قابل تخصیص سند</span>
          <span className="font-semibold text-fg tabular">
            {formatMoney(Math.max(0, maxTotal))}
          </span>
        </div>

        {loading && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        )}
        {!loading && error && (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-line py-8 text-center">
            <p className="text-[12.5px] text-bad">دریافت تراکنش‌های واجد شرایط ناموفق بود.</p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              تلاش دوباره
            </Button>
          </div>
        )}

        {!loading && !error && (
          <div className="scrollbar-slim max-h-[380px] overflow-auto rounded-xl border border-line">
            <table className="w-full min-w-[820px] text-[12.5px]">
              <thead className="sticky top-0 z-[2] bg-sec text-[11px] text-mute">
                <tr>
                  <th className="w-12 px-3 py-2 text-start font-medium">انتخاب</th>
                  <th className="px-3 py-2 text-start font-medium">شماره</th>
                  <th className="px-3 py-2 text-start font-medium">تاریخ</th>
                  <th className="px-3 py-2 text-start font-medium">روش</th>
                  <th className="px-3 py-2 text-end font-medium">مبلغ تراکنش</th>
                  <th className="px-3 py-2 text-end font-medium">تخصیص‌یافته</th>
                  <th className="px-3 py-2 text-end font-medium">بدون تخصیص</th>
                  <th className="px-3 py-2 text-start font-medium">مبلغ تخصیص به این سند</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((transaction) => {
                  const checked = transaction.id in draft;
                  const unallocated = transactionUnallocated(transaction);
                  const otherDrafts = selectedEntries
                    .filter(([id]) => id !== transaction.id)
                    .reduce((sum, [, raw]) => sum + (Number(toLatinDigits(raw)) || 0), 0);
                  const maxForRow = Math.max(0, Math.min(unallocated, maxTotal - otherDrafts));
                  return (
                    <tr
                      key={transaction.id}
                      className={
                        checked ? "border-t border-line bg-brand-soft/40" : "border-t border-line"
                      }
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label={`انتخاب تراکنش ${transaction.number}`}
                          checked={checked}
                          onChange={() => toggle(transaction)}
                          className="size-4 cursor-pointer rounded border-fieldline accent-[var(--brand)]"
                        />
                      </td>
                      <td className="px-3 py-2 font-medium text-brand tabular">
                        {transaction.number}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-fg2">
                        <DateCell value={transaction.occurredAt} />
                      </td>
                      <td className="px-3 py-2">
                        <TransactionMethodBadge method={transaction.method} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end tabular">
                        {formatMoney(transaction.amount, { unit: false })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end text-fg2 tabular">
                        {formatMoney(transaction.amount - unallocated, { unit: false })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-end font-medium text-fg tabular">
                        {formatMoney(unallocated, { unit: false })}
                      </td>
                      <td className="px-3 py-2">
                        {checked ? (
                          <div className="flex items-center gap-2">
                            <TextInput
                              aria-label={`مبلغ تخصیص تراکنش ${transaction.number}`}
                              inputMode="numeric"
                              placeholder="۰"
                              value={draft[transaction.id] ?? ""}
                              onChange={(event) => setAmount(transaction.id, event.target.value)}
                              className="h-8 w-[110px]"
                            />
                            <span className="whitespace-nowrap text-[10.5px] text-soft">
                              حداکثر {formatMoney(maxForRow, { unit: false })}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-soft">ابتدا انتخاب کنید</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <p className="px-4 py-10 text-center text-[12.5px] text-mute">
                {query.trim()
                  ? "تراکنشی با این عبارت پیدا نشد."
                  : "تراکنش واجد شرایطی با مانده بدون تخصیص وجود ندارد."}
              </p>
            )}
          </div>
        )}

        {formError && <p className="text-[12px] text-bad">{formError}</p>}
      </div>
    </Modal>
  );
}
