"use client";

import { useSession } from "@/lib/providers/session-provider";
import { ClinicDashboard } from "./clinic-dashboard";
import { FinanceDashboard } from "./finance-dashboard";
import { ReceptionDashboard } from "./reception-dashboard";
import { DoctorDashboard } from "@/features/doctor/doctor-dashboard";
import { PatientDashboard } from "@/features/portal/patient-dashboard";

/** The landing dashboard is chosen by the signed-in role. */
export function DashboardView() {
  const { session } = useSession();

  if (!session) return null;
  if (session.role === "specialist") return <DoctorDashboard />;
  if (session.role === "patient") return <PatientDashboard />;
  if (session.role === "reception") return <ReceptionDashboard />;
  if (session.role === "finance") return <FinanceDashboard />;
  return <ClinicDashboard />;
}
