import type { Role } from "@/lib/auth/types";

/**
 * Central role-based access control.
 *
 * Navigation and route guards both read from here, so a role's menu and the
 * pages it can actually open cannot drift apart.
 */

export type Capability =
  | "clinic.manage"
  | "finance.view"
  | "finance.manage"
  | "patients.view"
  | "patients.manage"
  | "appointments.manage"
  | "medical.view"
  | "medical.manage"
  | "sms.manage"
  | "portal.doctor"
  | "portal.patient";

const ALL_CAPABILITIES: Capability[] = [
  "clinic.manage",
  "finance.view",
  "finance.manage",
  "patients.view",
  "patients.manage",
  "appointments.manage",
  "medical.view",
  "medical.manage",
  "sms.manage",
  "portal.doctor",
  "portal.patient",
];

const CAPABILITIES: Record<Role, Capability[] | "*"> = {
  "clinic-admin": "*",
  specialist: [
    "medical.view",
    "medical.manage",
    "patients.view",
    "appointments.manage",
    "portal.doctor",
  ],
  patient: ["finance.view", "portal.patient"],
  reception: [
    "patients.view",
    "patients.manage",
    "appointments.manage",
    "medical.view",
    "sms.manage",
    "finance.view",
  ],
  finance: ["finance.view", "finance.manage", "patients.view"],
};

export function can(role: Role, capability: Capability): boolean {
  const allowed = CAPABILITIES[role];
  return allowed === "*" || allowed.includes(capability);
}

/** All routes each role may open. `*` means everything. */
const ROUTE_ACCESS: Record<Role, string[] | "*"> = {
  "clinic-admin": "*",
  specialist: ["/", "/doctor", "/settings"],
  patient: ["/", "/portal", "/settings"],
  reception: ["/", "/appointments", "/patients", "/specialists", "/rooms", "/sms", "/settings"],
  finance: [
    "/",
    "/patients",
    "/financial-docs",
    "/invoices",
    "/settlements",
    "/financial-reports",
    "/settings",
  ],
};

export const ROLE_HOME: Record<Role, string> = {
  "clinic-admin": "/",
  specialist: "/",
  patient: "/",
  reception: "/",
  finance: "/",
};

export function canAccessPath(role: Role, path: string): boolean {
  const access = ROUTE_ACCESS[role];
  if (access === "*") return true;
  const clean = path.split("?")[0].replace(/\/+$/, "") || "/";
  /* Finance can read patient files and finances, but not create/edit patients. */
  if (role === "finance" && /^\/patients\/(new|[^/]+\/edit)$/.test(clean)) return false;
  return access.some((prefix) => {
    if (prefix === "/") return clean === "/";
    return clean === prefix || clean.startsWith(`${prefix}/`);
  });
}

export { ALL_CAPABILITIES };
