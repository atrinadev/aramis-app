import { apiClient } from "@/lib/api/client";
import type {
  DiscountType,
  FinancialAuditEntry,
  FinancialReport,
  FinancialSummary,
  Invoice,
  ListResult,
  Settlement,
  SettlementStatus,
  Transaction,
  TransactionDirection,
  TransactionMethod,
} from "@/lib/api/types";

export interface TransactionAllocationInput {
  documentType: "invoice" | "settlement";
  documentId: string;
  amount: number;
}

export interface TransactionInput {
  patientId?: string | null;
  specialistId?: string | null;
  counterpartyName?: string | null;
  /** Profile context sent when the form was opened from a locked profile. */
  contextPatientId?: string;
  contextSpecialistId?: string;
  occurredAt: string;
  title: string;
  amount: number;
  method: TransactionMethod;
  direction: TransactionDirection;
  notes?: string;
  createdBy?: string;
  allocations?: TransactionAllocationInput[];
}

export interface InvoiceInput {
  patientId: string;
  contextPatientId?: string;
  issuedAt: string;
  dueDate?: string | null;
  appointmentIds: string[];
  discountType: DiscountType;
  discountValue: number;
  notes?: string;
  allocations?: { transactionId: string; amount: number }[];
  removeAllocationIds?: string[];
  actor?: string;
}

export interface SettlementInput {
  specialistId: string;
  contextSpecialistId?: string;
  periodStart: string;
  periodEnd: string;
  appointmentIds: string[];
  notes?: string;
  allocations?: { transactionId: string; amount: number }[];
  createdBy?: string;
}

export const financeApi = {
  invoices: (
    params: {
      patientId?: string;
      q?: string;
      status?: string;
      limit?: number;
    } = {},
  ) => apiClient.request<ListResult<Invoice>>("/invoices", { query: { ...params } }),
  invoice: (id: string) => apiClient.request<Invoice>(`/invoices/${id}`),
  createInvoice: (input: InvoiceInput) =>
    apiClient.request<Invoice>("/invoices", { method: "POST", body: input }),
  updateInvoice: (id: string, input: Partial<InvoiceInput>) =>
    apiClient.request<Invoice>(`/invoices/${id}`, { method: "PATCH", body: input }),
  cancelInvoice: (id: string, reason: string, actor?: string) =>
    apiClient.request<Invoice>(`/invoices/${id}`, {
      method: "DELETE",
      body: { reason, actor },
    }),
  removeInvoice: (id: string) =>
    apiClient.request<Invoice>(`/invoices/${id}`, {
      method: "DELETE",
      body: { reason: "لغو فاکتور" },
    }),

  transactions: (
    params: {
      direction?: TransactionDirection;
      patientId?: string;
      specialistId?: string;
      q?: string;
      limit?: number;
    } = {},
  ) => apiClient.request<ListResult<Transaction>>("/transactions", { query: { ...params } }),
  transaction: (id: string) => apiClient.request<Transaction>(`/transactions/${id}`),
  createTransaction: (input: TransactionInput) =>
    apiClient.request<Transaction>("/transactions", { method: "POST", body: input }),

  settlements: (
    params: {
      specialistId?: string;
      status?: SettlementStatus | "";
      q?: string;
      limit?: number;
    } = {},
  ) => apiClient.request<ListResult<Settlement>>("/settlements", { query: { ...params } }),
  settlement: (id: string) => apiClient.request<Settlement>(`/settlements/${id}`),
  createSettlement: (input: SettlementInput) =>
    apiClient.request<Settlement>("/settlements", { method: "POST", body: input }),
  updateSettlement: (
    id: string,
    input: { status?: SettlementStatus; notes?: string; reason?: string; actor?: string },
  ) => apiClient.request<Settlement>(`/settlements/${id}`, { method: "PATCH", body: input }),
  cancelSettlement: (id: string, reason: string, actor?: string) =>
    apiClient.request<Settlement>(`/settlements/${id}`, {
      method: "DELETE",
      body: { reason, actor },
    }),

  audit: (params: { documentType?: string; documentId?: string } = {}) =>
    apiClient.request<ListResult<FinancialAuditEntry>>("/financial/audit", {
      query: { ...params },
    }),

  summary: (scope: "patient" | "specialist", id: string) =>
    apiClient.request<FinancialSummary>("/financial/summary", { query: { scope, id } }),
  report: () => apiClient.request<FinancialReport>("/financial/report"),
};
