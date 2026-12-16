import type { UserRole } from "@/lib/api/types";

/** Login roles. Clinic staff roles are `UserRole`; patients get their own portal. */
export type Role = UserRole | "patient";

export interface RoleMeta {
  value: Role;
  label: string;
  short: string;
}

/** Every role that can sign in, including the patient portal. */
export const AUTH_ROLES: RoleMeta[] = [
  { value: "clinic-admin", label: "مدیر کلینیک", short: "مدیر" },
  { value: "specialist", label: "پزشک / درمانگر", short: "پزشک" },
  { value: "patient", label: "مراجع", short: "مراجع" },
  { value: "reception", label: "پذیرش", short: "پذیرش" },
  { value: "finance", label: "امور مالی", short: "مالی" },
];

/** Staff access levels stay limited to clinic employees. */
export const USER_ROLES: { value: UserRole; label: string; short: string }[] = [
  { value: "clinic-admin", label: "مدیر کلینیک", short: "مدیر" },
  { value: "specialist", label: "پزشک / درمانگر", short: "پزشک" },
  { value: "reception", label: "پذیرش", short: "پذیرش" },
  { value: "finance", label: "امور مالی", short: "مالی" },
];

export const roleLabel = (role: Role) => AUTH_ROLES.find((r) => r.value === role)?.label ?? role;
export const roleShort = (role: Role) => AUTH_ROLES.find((r) => r.value === role)?.short ?? role;

export interface Clinic {
  id: string;
  name: string;
}

export const CLINICS: Clinic[] = [
  { id: "c1", name: "کلینیک آویسا" },
  { id: "c2", name: "کلینیک ابراز" },
];

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
}

export interface Session {
  user: AuthUser;
  clinic: Clinic;
  role: Role;
  /** The doctor profile this session acts as (specialist role only). */
  specialistId?: string;
  /** The patient profile this session acts as (patient role only). */
  patientId?: string;
}

/**
 * Demo identities used by the mock auth boundary. A real backend would return
 * these IDs with the session payload instead.
 */
export const ROLE_PROFILES: Record<
  Role,
  { name: string; phone: string; specialistId?: string; patientId?: string }
> = {
  "clinic-admin": { name: "دکتر علی محرابی", phone: "۰۹۱۲۱۲۳۴۵۶۷" },
  specialist: { name: "دکتر سینا کاشی", phone: "۰۹۱۲۳۴۵۶۷۸۹", specialistId: "s1" },
  patient: { name: "سارا احمدی", phone: "۰۹۱۵۴۶۸۹۸۲۱", patientId: "p1" },
  reception: { name: "زهرا رضایی", phone: "۰۹۱۹۸۷۶۵۴۳۲" },
  finance: { name: "امیر کریمی", phone: "۰۹۳۵۱۲۳۴۵۶۷" },
};

/** Fills missing profile IDs on sessions saved before role panels existed. */
export function normalizeSession(session: Session): Session {
  const profile = ROLE_PROFILES[session.role];
  return {
    ...session,
    specialistId: session.specialistId ?? profile.specialistId,
    patientId: session.patientId ?? profile.patientId,
  };
}

export type LoginMode = "password" | "otp";
