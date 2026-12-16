import type { RouteDefinition } from "@/lib/route-types";
import { PortalAppointments } from "./portal-appointments";
import { PortalInvoices } from "./portal-invoices";
import { PortalPlanDetail } from "./portal-plan-detail";
import { PortalPlans } from "./portal-plans";
import { PortalProfile } from "./portal-profile";

export const portalRoutes: RouteDefinition[] = [
  { pattern: "portal/appointments", render: () => <PortalAppointments /> },
  { pattern: "portal/plans", render: () => <PortalPlans /> },
  { pattern: "portal/plans/:id", render: ({ id }) => <PortalPlanDetail id={id} /> },
  { pattern: "portal/invoices", render: () => <PortalInvoices /> },
  { pattern: "portal/profile", render: () => <PortalProfile /> },
];
