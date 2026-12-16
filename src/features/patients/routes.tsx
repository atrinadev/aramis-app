import type { RouteDefinition } from "@/lib/route-types";
import { PatientForm } from "./patient-form";
import { PatientPanel } from "./patient-panel";
import { PatientsList } from "./patients-list";
import { InvoiceView } from "@/features/finance/invoice-view";
import { InvoiceForm } from "@/features/finance/invoice-form";
import { TransactionForm } from "@/features/finance/transaction-form";
import { TransactionView } from "@/features/finance/transaction-view";

export const patientRoutes: RouteDefinition[] = [
  { pattern: "patients", render: () => <PatientsList /> },
  { pattern: "patients/new", render: () => <PatientForm /> },
  { pattern: "patients/:id", render: ({ id }) => <PatientPanel id={id} tab="info" /> },
  { pattern: "patients/:id/edit", render: ({ id }) => <PatientForm editId={id} /> },
  { pattern: "patients/:id/medical", render: ({ id }) => <PatientPanel id={id} tab="medical" /> },
  {
    pattern: "patients/:id/financial",
    render: ({ id }) => <PatientPanel id={id} tab="financial" />,
  },
  {
    pattern: "patients/:id/financial/new",
    render: ({ id }) => <TransactionForm patientId={id} backHref={`/patients/${id}/financial`} />,
  },
  {
    pattern: "patients/:id/financial/invoice/new",
    render: ({ id }) => <InvoiceForm patientId={id} backHref={`/patients/${id}/financial`} />,
  },
  {
    pattern: "patients/:id/financial/invoice/:n",
    render: ({ id, n }) => (
      <InvoiceView
        id={n}
        backHref={`/patients/${id}/financial`}
        paymentHref={`/patients/${id}/financial/new?invoiceId=${n}`}
      />
    ),
  },
  {
    pattern: "patients/:id/financial/transaction/:n",
    render: ({ id, n }) => <TransactionView id={n} backHref={`/patients/${id}/financial`} />,
  },
];
