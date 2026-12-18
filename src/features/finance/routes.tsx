import type { RouteDefinition } from "@/lib/route-types";
import { FinancialDocs } from "./financial-docs";
import { FinancialReports } from "./financial-reports";
import { InvoiceForm } from "./invoice-form";
import { InvoiceView } from "./invoice-view";
import { SettlementForm } from "./settlement-form";
import { SettlementView } from "./settlement-view";
import { TransactionForm } from "./transaction-form";
import { TransactionView } from "./transaction-view";

export const financeRoutes: RouteDefinition[] = [
  { pattern: "financial-docs", render: () => <FinancialDocs /> },
  { pattern: "financial-docs/new", render: () => <TransactionForm /> },
  {
    pattern: "financial-docs/transaction/:id",
    render: ({ id }) => <TransactionView id={id} backHref="/financial-docs" />,
  },
  { pattern: "financial-reports", render: () => <FinancialReports /> },
  { pattern: "invoices", render: () => <FinancialDocs initialTab="invoices" /> },
  { pattern: "invoices/new", render: () => <InvoiceForm /> },
  {
    pattern: "invoices/:id",
    render: ({ id }) => (
      <InvoiceView id={id} backHref="/invoices" paymentHref="/financial-docs/new" />
    ),
  },
  { pattern: "invoices/:id/edit", render: ({ id }) => <InvoiceForm editId={id} /> },
  { pattern: "settlements", render: () => <FinancialDocs initialTab="settlements" /> },
  { pattern: "settlements/new", render: () => <SettlementForm /> },
  { pattern: "settlements/:id", render: ({ id }) => <SettlementView id={id} /> },
];
