import type { RouteDefinition } from "@/lib/route-types";
import { AssessmentForm } from "./assessment-form";
import { AssessmentsList } from "./assessments-list";

export const assessmentRoutes: RouteDefinition[] = [
  { pattern: "assessments", render: () => <AssessmentsList /> },
  { pattern: "assessments/new", render: () => <AssessmentForm /> },
  { pattern: "assessments/:id/edit", render: ({ id }) => <AssessmentForm editId={id} /> },
];
