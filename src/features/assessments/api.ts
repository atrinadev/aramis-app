import { apiClient } from "@/lib/api/client";
import type { AppointmentStatus, Assessment, ListResult, PaymentStatus } from "@/lib/api/types";

export interface AssessmentInput {
  patientName: string;
  phone: string;
  specialistId: string;
  specialistName: string;
  type: string;
  startsAt: string;
  status?: AppointmentStatus;
  paymentStatus?: PaymentStatus;
  amount: number;
}

export const assessmentsApi = {
  list: (
    params: {
      q?: string;
      status?: AppointmentStatus | "";
      specialistId?: string;
      phone?: string;
    } = {},
  ) => apiClient.request<ListResult<Assessment>>("/assessments", { query: { ...params } }),
  get: (id: string) => apiClient.request<Assessment>(`/assessments/${id}`),
  create: (input: AssessmentInput) =>
    apiClient.request<Assessment>("/assessments", { method: "POST", body: input }),
  update: (id: string, input: Partial<AssessmentInput>) =>
    apiClient.request<Assessment>(`/assessments/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/assessments/${id}`, { method: "DELETE" }),
};
