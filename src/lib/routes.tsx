import Link from "next/link";
import type { ReactNode } from "react";
import { DashboardView } from "@/features/dashboard/dashboard-view";
import { appointmentRoutes } from "@/features/appointments/routes";
import { assessmentRoutes } from "@/features/assessments/routes";
import { roomRoutes } from "@/features/rooms/routes";
import { treatmentPlanRoutes } from "@/features/treatment-plans/routes";
import { patientRoutes } from "@/features/patients/routes";
import { specialistRoutes } from "@/features/specialists/routes";
import { staffRoutes } from "@/features/staff/routes";
import { adminRoutes } from "@/features/admins/routes";
import { financeRoutes } from "@/features/finance/routes";
import { smsRoutes } from "@/features/sms/routes";
import { settingsRoutes } from "@/features/settings/routes";
import { doctorRoutes } from "@/features/doctor/routes";
import { portalRoutes } from "@/features/portal/routes";
import type { RouteDefinition } from "./route-types";

/**
 * Feature modules own their screens and route patterns; the shell only merges
 * them and resolves the current path. Adding a screen therefore never touches
 * this file beyond its own feature folder (and this list, once per module).
 */
const ROUTES: RouteDefinition[] = [
  ...appointmentRoutes,
  ...assessmentRoutes,
  ...roomRoutes,
  ...treatmentPlanRoutes,
  ...patientRoutes,
  ...specialistRoutes,
  ...staffRoutes,
  ...adminRoutes,
  ...financeRoutes,
  ...smsRoutes,
  ...settingsRoutes,
  ...doctorRoutes,
  ...portalRoutes,
];

const decode = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

export function resolveRoute(path: string): ReactNode {
  const segments = path.split("/").filter(Boolean).map(decode);

  if (segments.length === 0) return <DashboardView />;

  for (const route of ROUTES) {
    const pattern = route.pattern.split("/");
    if (pattern.length !== segments.length) continue;

    const params: Record<string, string> = {};
    const matches = pattern.every((part, index) => {
      if (part.startsWith(":")) {
        params[part.slice(1)] = segments[index];
        return true;
      }
      return part === segments[index];
    });

    if (matches) return route.render(params);
  }

  return (
    <div className="flex flex-col items-center gap-3 py-24 text-center">
      <p className="text-[26px] font-bold text-fg">صفحه پیدا نشد</p>
      <p className="text-[13px] text-mute">مسیر مورد نظر وجود ندارد یا حذف شده است.</p>
      <Link href="/" className="mt-2 text-[14px] font-medium text-brand hover:underline">
        بازگشت به داشبورد
      </Link>
    </div>
  );
}
