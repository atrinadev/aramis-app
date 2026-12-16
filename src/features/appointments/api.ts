import { apiClient } from "@/lib/api/client";
import type { Appointment, AppointmentStatus, ListResult, PaymentStatus } from "@/lib/api/types";

export interface AppointmentListParams {
  q?: string;
  period?: "today" | "upcoming";
  status?: AppointmentStatus | "";
  sort?: "date-asc" | "date-desc";
  patientId?: string;
  specialistId?: string;
  planId?: string;
  invoiceable?: boolean;
  settleable?: boolean;
  limit?: number;
}

export interface AppointmentInput {
  patientId: string;
  patientName?: string;
  specialistId: string;
  specialistName?: string;
  serviceId?: string | null;
  serviceTitle: string;
  startsAt: string;
  durationMin: number;
  roomId?: string | null;
  roomName?: string | null;
  status?: AppointmentStatus;
  paymentStatus?: PaymentStatus;
  amount: number;
  planId?: string | null;
  invoiceId?: string | null;
  invoiceNumber?: string | null;
}

export const appointmentsApi = {
  list: (params: AppointmentListParams = {}) =>
    apiClient.request<ListResult<Appointment>>("/appointments", { query: { ...params } }),
  get: (id: string) => apiClient.request<Appointment>(`/appointments/${id}`),
  create: (input: AppointmentInput) =>
    apiClient.request<Appointment>("/appointments", { method: "POST", body: input }),
  update: (id: string, input: Partial<AppointmentInput>) =>
    apiClient.request<Appointment>(`/appointments/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/appointments/${id}`, { method: "DELETE" }),
};
