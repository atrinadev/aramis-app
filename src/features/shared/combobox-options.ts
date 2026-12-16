import type { ComboboxOption } from "@/components/ui";
import type {
  Appointment,
  ContactGroup,
  Invoice,
  Patient,
  Room,
  Service,
  Specialist,
  TreatmentPlan,
} from "@/lib/api/types";
import { formatDateTime } from "@/lib/format/dates";
import { formatMoney, formatNumber } from "@/lib/format/numbers";

/** Shared option mapping for async selectors, so every form reads the same. */

export const patientOption = (patient: Patient): ComboboxOption<Patient> => ({
  value: patient.id,
  label: patient.name,
  description: patient.phone,
  avatar: patient.name,
  data: patient,
});

export const specialistOption = (specialist: Specialist): ComboboxOption<Specialist> => ({
  value: specialist.id,
  label: specialist.name,
  description: `${specialist.specialty} · ${specialist.phone}`,
  avatar: specialist.name,
  data: specialist,
});

export const roomOption = (room: Room): ComboboxOption<Room> => ({
  value: room.id,
  label: room.name,
  description: `${room.usage} · ظرفیت ${formatNumber(room.capacity)}${
    room.status === "disabled" ? " · غیرفعال" : ""
  }`,
  disabled: room.status === "disabled",
  data: room,
});

export const serviceOption = (service: Service): ComboboxOption<Service> => ({
  value: service.id,
  label: service.title,
  description: `${formatNumber(service.durationMin)} دقیقه · ${formatMoney(service.price)}`,
  disabled: service.status !== "active",
  data: service,
});

export const planOption = (plan: TreatmentPlan): ComboboxOption<TreatmentPlan> => ({
  value: plan.id,
  label: plan.title,
  description: `${plan.patientName} · ${formatNumber(plan.completedSessions)} از ${formatNumber(
    plan.sessionsCount,
  )} جلسه`,
  data: plan,
});

export const invoiceOption = (invoice: Invoice): ComboboxOption<Invoice> => ({
  value: invoice.id,
  label: `فاکتور ${invoice.number}`,
  description: `${invoice.patientName} · مانده ${formatMoney(
    Math.max(0, invoice.total - invoice.paid),
  )}`,
  data: invoice,
});

export const appointmentOption = (appointment: Appointment): ComboboxOption<Appointment> => ({
  value: appointment.id,
  label: formatDateTime(appointment.startsAt),
  description: `${appointment.specialistName} · ${appointment.serviceTitle}`,
  data: appointment,
});

export const contactGroupOption = (group: ContactGroup): ComboboxOption<ContactGroup> => ({
  value: group.id,
  label: group.name,
  description: `${formatNumber(group.patientIds.length)} مخاطب`,
  data: group,
});
