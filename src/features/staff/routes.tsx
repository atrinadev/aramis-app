import type { RouteDefinition } from "@/lib/route-types";
import { StaffForm } from "./staff-form";
import { StaffList } from "./staff-list";
import { StaffPanel } from "./staff-panel";

export const staffRoutes: RouteDefinition[] = [
  { pattern: "staff", render: () => <StaffList /> },
  { pattern: "staff/new", render: () => <StaffForm /> },
  { pattern: "staff/:id", render: ({ id }) => <StaffPanel id={id} tab="info" /> },
  { pattern: "staff/:id/job", render: ({ id }) => <StaffPanel id={id} tab="job" /> },
  { pattern: "staff/:id/account", render: ({ id }) => <StaffPanel id={id} tab="account" /> },
  { pattern: "staff/:id/edit", render: ({ id }) => <StaffForm editId={id} /> },
];
