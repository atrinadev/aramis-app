import type { IconName } from "@/components/icons";
import type { Role } from "@/lib/auth/types";

export interface NavItem {
  label: string;
  href: string;
  icon: IconName;
  /** Roles that can see the item. Omit for everyone. */
  roles?: Role[];
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const ALL_ROLES: Role[] = ["clinic-admin", "specialist", "patient", "reception", "finance"];

/**
 * Single source of truth for navigation. Access rules live next to the items,
 * so hiding a module (and later guarding its routes) is a one-line change.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    label: "مرور",
    items: [{ label: "داشبورد", href: "/", icon: "grid", roles: ALL_ROLES }],
  },
  {
    id: "operations",
    label: "عملیات کلینیک",
    items: [
      {
        label: "نوبت‌ها",
        href: "/appointments",
        icon: "calendar",
        roles: ["clinic-admin", "reception"],
      },
      { label: "اتاق‌ها", href: "/rooms", icon: "door", roles: ["clinic-admin", "reception"] },
      {
        label: "ارزیابی‌ها",
        href: "/assessments",
        icon: "clipboard",
        roles: ["clinic-admin"],
      },
      {
        label: "برنامه‌های درمان",
        href: "/treatment-plans",
        icon: "file",
        roles: ["clinic-admin"],
      },
    ],
  },
  {
    id: "doctor",
    label: "پنل پزشک",
    items: [
      {
        label: "نوبت‌های من",
        href: "/doctor/appointments",
        icon: "calendar",
        roles: ["specialist"],
      },
      {
        label: "مراجعان من",
        href: "/doctor/patients",
        icon: "users",
        roles: ["specialist"],
      },
      {
        label: "برنامه‌های درمان من",
        href: "/doctor/plans",
        icon: "file",
        roles: ["specialist"],
      },
      {
        label: "ارزیابی‌های من",
        href: "/doctor/assessments",
        icon: "clipboard",
        roles: ["specialist"],
      },
      {
        label: "درآمد و تسویه من",
        href: "/doctor/finance",
        icon: "wallet",
        roles: ["specialist"],
      },
    ],
  },
  {
    id: "portal",
    label: "پنل مراجع",
    items: [
      {
        label: "نوبت‌های من",
        href: "/portal/appointments",
        icon: "calendar",
        roles: ["patient"],
      },
      {
        label: "برنامه درمان من",
        href: "/portal/plans",
        icon: "file",
        roles: ["patient"],
      },
      {
        label: "صورتحساب‌ها",
        href: "/portal/invoices",
        icon: "wallet",
        roles: ["patient"],
      },
      {
        label: "پروفایل من",
        href: "/portal/profile",
        icon: "user",
        roles: ["patient"],
      },
    ],
  },
  {
    id: "people",
    label: "افراد",
    items: [
      {
        label: "مراجعان",
        href: "/patients",
        icon: "users",
        roles: ["clinic-admin", "reception", "finance"],
      },
      {
        label: "متخصصین",
        href: "/specialists",
        icon: "steth",
        roles: ["clinic-admin", "reception"],
      },
      { label: "پرسنل", href: "/staff", icon: "idcard", roles: ["clinic-admin"] },
      { label: "مدیران", href: "/admins", icon: "shield", roles: ["clinic-admin"] },
    ],
  },
  {
    id: "finance",
    label: "مالی",
    items: [
      {
        label: "اسناد مالی",
        href: "/financial-docs",
        icon: "wallet",
        roles: ["clinic-admin", "finance"],
      },
      {
        label: "فاکتورها",
        href: "/invoices",
        icon: "file",
        roles: ["clinic-admin", "finance"],
      },
      {
        label: "تسویه متخصصان",
        href: "/settlements",
        icon: "steth",
        roles: ["clinic-admin", "finance"],
      },
      {
        label: "گزارشات مالی",
        href: "/financial-reports",
        icon: "chart",
        roles: ["clinic-admin", "finance"],
      },
    ],
  },
  {
    id: "system",
    label: "سیستم",
    items: [
      { label: "پنل پیامک", href: "/sms", icon: "message", roles: ["clinic-admin", "reception"] },
      { label: "تنظیمات", href: "/settings", icon: "sliders", roles: ALL_ROLES },
    ],
  },
];

export function navigationForRole(role: Role): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.roles || item.roles.includes(role)),
  })).filter((group) => group.items.length > 0);
}

/** Per-role landing page. Every role currently starts on its own dashboard. */
export const HOME_BY_ROLE: Record<Role, string> = {
  "clinic-admin": "/",
  specialist: "/",
  patient: "/",
  reception: "/",
  finance: "/",
};
