import type { RouteDefinition } from "@/lib/route-types";
import { FinancialDocs } from "./financial-docs";
import { FinancialReports } from "./financial-reports";
import { InvoiceForm } from "./invoice-form";
import { InvoiceView } from "./invoice-view";
import { InvoicesList } from "./invoices-list";
import { SettlementForm } from "./settlement-form";
import { SettlementsList } from "./settlements-list";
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
  { pattern: "invoices", render: () => <InvoicesList /> },
  { pattern: "invoices/new", render: () => <InvoiceForm /> },
  {
    pattern: "invoices/:id",
    render: ({ id }) => (
      <InvoiceView id={id} backHref="/invoices" paymentHref="/financial-docs/new" />
    ),
  },
  { pattern: "invoices/:id/edit", render: ({ id }) => <InvoiceForm editId={id} /> },
  { pattern: "settlements", render: () => <SettlementsList /> },
  { pattern: "settlements/new", render: () => <SettlementForm /> },
  { pattern: "settlements/:id", render: ({ id }) => <SettlementView id={id} /> },
];
