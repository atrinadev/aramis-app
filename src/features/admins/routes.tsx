import type { RouteDefinition } from "@/lib/route-types";
import { AdminForm } from "./admin-form";
import { AdminsList } from "./admins-list";

export const adminRoutes: RouteDefinition[] = [
  { pattern: "admins", render: () => <AdminsList /> },
  { pattern: "admins/new", render: () => <AdminForm /> },
  { pattern: "admins/:id/edit", render: ({ id }) => <AdminForm editId={id} /> },
];
