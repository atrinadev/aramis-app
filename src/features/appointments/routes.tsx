import type { RouteDefinition } from "@/lib/route-types";
import { AppointmentForm } from "./appointment-form";
import { AppointmentsList } from "./appointments-list";

export const appointmentRoutes: RouteDefinition[] = [
  { pattern: "appointments", render: () => <AppointmentsList /> },
  { pattern: "appointments/new", render: () => <AppointmentForm /> },
  { pattern: "appointments/:id/edit", render: ({ id }) => <AppointmentForm editId={id} /> },
];
