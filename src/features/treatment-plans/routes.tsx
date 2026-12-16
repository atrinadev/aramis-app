import type { RouteDefinition } from "@/lib/route-types";
import { PlanDetail } from "./plan-detail";
import { PlanForm } from "./plan-form";
import { PlansList } from "./plans-list";

export const treatmentPlanRoutes: RouteDefinition[] = [
  { pattern: "treatment-plans", render: () => <PlansList /> },
  { pattern: "treatment-plans/new", render: () => <PlanForm /> },
  { pattern: "treatment-plans/:id", render: ({ id }) => <PlanDetail id={id} /> },
  { pattern: "treatment-plans/:id/edit", render: ({ id }) => <PlanForm editId={id} /> },
];
