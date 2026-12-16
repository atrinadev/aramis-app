import type { RouteDefinition } from "@/lib/route-types";
import { DoctorAppointments } from "./doctor-appointments";
import { DoctorAssessments } from "./doctor-assessments";
import { DoctorFinance } from "./doctor-finance";
import { DoctorPatientDetail } from "./doctor-patient-detail";
import { DoctorPatients } from "./doctor-patients";
import { DoctorPlanDetail } from "./doctor-plan-detail";
import { DoctorPlans } from "./doctor-plans";
import { SettlementView } from "@/features/finance/settlement-view";

export const doctorRoutes: RouteDefinition[] = [
  { pattern: "doctor/appointments", render: () => <DoctorAppointments /> },
  { pattern: "doctor/patients", render: () => <DoctorPatients /> },
  { pattern: "doctor/patients/:id", render: ({ id }) => <DoctorPatientDetail id={id} /> },
  { pattern: "doctor/plans", render: () => <DoctorPlans /> },
  { pattern: "doctor/plans/:id", render: ({ id }) => <DoctorPlanDetail id={id} /> },
  { pattern: "doctor/assessments", render: () => <DoctorAssessments /> },
  { pattern: "doctor/finance", render: () => <DoctorFinance /> },
  {
    pattern: "doctor/finance/:id",
    render: ({ id }) => <SettlementView id={id} backHref="/doctor/finance" readOnly />,
  },
];
