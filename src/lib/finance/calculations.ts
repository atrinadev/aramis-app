import type {
  DiscountType,
  Invoice,
  InvoiceStatus,
  Settlement,
  SettlementLine,
  SettlementStatus,
  Transaction,
  TransactionAllocation,
} from "@/lib/api/types";

/**
 * Central financial calculations. The UI and the mock backend both use these
 * helpers so totals, balances and statuses cannot drift between screens.
 */

export const sumMoney = (values: number[]): number => values.reduce((sum, value) => sum + value, 0);

export const clampMoney = (value: number, max: number): number =>
  Math.max(0, Math.min(Math.round(value), Math.max(0, Math.round(max))));

export function invoiceDiscountAmount(subtotal: number, type: DiscountType, value: number): number {
  const raw = type === "percent" ? (subtotal * Math.max(0, value)) / 100 : Math.max(0, value);
  return clampMoney(raw, subtotal);
}

export function invoiceFinalAmount(subtotal: number, type: DiscountType, value: number): number {
  return Math.max(0, subtotal - invoiceDiscountAmount(subtotal, type, value));
}

export function allocatedAmount(
  allocations: TransactionAllocation[],
  documentType?: TransactionAllocation["documentType"],
  documentId?: string,
): number {
  return sumMoney(
    allocations
      .filter(
        (allocation) =>
          (!documentType || allocation.documentType === documentType) &&
          (!documentId || allocation.documentId === documentId),
      )
      .map((allocation) => allocation.amount),
  );
}

export const transactionUnallocated = (transaction: Transaction): number =>
  Math.max(0, transaction.amount - allocatedAmount(transaction.allocations));

export const invoiceBalance = (invoice: Invoice): number =>
  Math.max(0, invoice.total - invoice.paid);

export const invoiceStatusOf = (total: number, paid: number, cancelled = false): InvoiceStatus => {
  if (cancelled) return "cancelled";
  if (total <= 0) return "paid";
  if (paid >= total) return "paid";
  return paid > 0 ? "partial" : "unpaid";
};

export const specialistShare = (serviceAmount: number, commissionPct: number): number =>
  Math.round((serviceAmount * Math.max(0, Math.min(100, commissionPct))) / 100);

export interface SettlementTotals {
  totalRevenue: number;
  totalEntitlement: number;
  paid: number;
  balance: number;
}

export function settlementTotals(
  settlement: Pick<Settlement, "lines" | "paid" | "status">,
): SettlementTotals {
  const totalRevenue = sumMoney(settlement.lines.map((line) => line.serviceAmount));
  const totalEntitlement = sumMoney(settlement.lines.map((line) => line.share));
  const paid = settlement.status === "cancelled" ? 0 : settlement.paid;
  return {
    totalRevenue,
    totalEntitlement,
    paid,
    balance: Math.max(0, totalEntitlement - paid),
  };
}

export function settlementStatusOf(
  current: SettlementStatus,
  totalEntitlement: number,
  paid: number,
): SettlementStatus {
  if (current === "cancelled" || current === "draft" || current === "pending") return current;
  if (totalEntitlement <= 0 || paid >= totalEntitlement) return "paid";
  return paid > 0 ? "partial" : "approved";
}

export interface ServiceSessionGroup<T> {
  serviceTitle: string;
  sessions: T[];
  count: number;
  amount: number;
  share?: number;
}

/** Group invoice/settlement session lines by service while preserving order. */
export function groupSessionsByService<T>(
  sessions: T[],
  getService: (session: T) => string,
  getAmount: (session: T) => number,
  getShare?: (session: T) => number,
): ServiceSessionGroup<T>[] {
  const groups = new Map<string, ServiceSessionGroup<T>>();
  for (const session of sessions) {
    const title = getService(session);
    const group =
      groups.get(title) ??
      ({
        serviceTitle: title,
        sessions: [],
        count: 0,
        amount: 0,
        share: getShare ? 0 : undefined,
      } as ServiceSessionGroup<T>);
    group.sessions.push(session);
    group.count += 1;
    group.amount += getAmount(session);
    if (getShare && group.share !== undefined) group.share += getShare(session);
    groups.set(title, group);
  }
  return [...groups.values()];
}

/** Applies paid allocations to an invoice and returns the synced record. */
export function applyInvoicePayments(invoice: Invoice, paid: number): Invoice {
  const nextPaid = Math.max(0, Math.min(paid, invoice.total));
  return {
    ...invoice,
    paid: nextPaid,
    status: invoiceStatusOf(invoice.total, nextPaid, invoice.status === "cancelled"),
  };
}

/** Recomputes settlement totals/payments from its lines and explicit paid amount. */
export function applySettlementPayments(settlement: Settlement, paid: number): Settlement {
  const totals = settlementTotals({ ...settlement, paid });
  const nextPaid = Math.max(0, Math.min(paid, totals.totalEntitlement));
  return {
    ...settlement,
    totalRevenue: totals.totalRevenue,
    totalEntitlement: totals.totalEntitlement,
    paid: nextPaid,
    status: settlementStatusOf(settlement.status, totals.totalEntitlement, nextPaid),
  };
}

export const settlementLineShare = (line: SettlementLine): number => line.share;
