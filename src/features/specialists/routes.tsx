import type { RouteDefinition } from "@/lib/route-types";
import { SpecialistForm } from "./specialist-form";
import { SpecialistPanel } from "./specialist-panel";
import { SpecialistsList } from "./specialists-list";
import { ServiceForm } from "./service-form";
import { InvoiceView } from "@/features/finance/invoice-view";
import { SettlementForm } from "@/features/finance/settlement-form";
import { TransactionForm } from "@/features/finance/transaction-form";
import { TransactionView } from "@/features/finance/transaction-view";

export const specialistRoutes: RouteDefinition[] = [
  { pattern: "specialists", render: () => <SpecialistsList /> },
  { pattern: "specialists/new", render: () => <SpecialistForm /> },
  { pattern: "specialists/:id", render: ({ id }) => <SpecialistPanel id={id} tab="info" /> },
  { pattern: "specialists/:id/edit", render: ({ id }) => <SpecialistForm editId={id} /> },
  {
    pattern: "specialists/:id/sessions",
    render: ({ id }) => <SpecialistPanel id={id} tab="sessions" />,
  },
  {
    pattern: "specialists/:id/financial",
    render: ({ id }) => <SpecialistPanel id={id} tab="financial" />,
  },
  {
    pattern: "specialists/:id/financial/new",
    render: ({ id }) => (
      <TransactionForm
        specialistId={id}
        backHref={`/specialists/${id}/financial`}
        defaultDirection="out"
        defaultTitle="تسویه سهم متخصص"
      />
    ),
  },
  {
    pattern: "specialists/:id/financial/settlement/new",
    render: ({ id }) => (
      <SettlementForm specialistId={id} backHref={`/specialists/${id}/financial`} />
    ),
  },
  {
    pattern: "specialists/:id/financial/invoice/:n",
    render: ({ id, n }) => <InvoiceView id={n} backHref={`/specialists/${id}/financial`} />,
  },
  {
    pattern: "specialists/:id/financial/transaction/:n",
    render: ({ id, n }) => <TransactionView id={n} backHref={`/specialists/${id}/financial`} />,
  },
  {
    pattern: "specialists/:id/services",
    render: ({ id }) => <SpecialistPanel id={id} tab="services" />,
  },
  {
    pattern: "specialists/:id/services/new",
    render: ({ id }) => <ServiceForm specialistId={id} />,
  },
  {
    pattern: "specialists/:id/services/:sid/edit",
    render: ({ id, sid }) => <ServiceForm specialistId={id} editId={sid} />,
  },
];
