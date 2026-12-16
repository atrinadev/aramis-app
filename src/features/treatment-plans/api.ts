import { apiClient } from "@/lib/api/client";
import type { ListResult, PlanStatus, TreatmentPlan } from "@/lib/api/types";

export interface PlanInput {
  title: string;
  patientId: string;
  patientName: string;
  specialistId: string;
  specialistName: string;
  status?: PlanStatus;
  sessionsCount: number;
  startsAt: string;
  notes?: string;
}

export const plansApi = {
  list: (
    params: {
      q?: string;
      status?: PlanStatus | "";
      patientId?: string;
      specialistId?: string;
      limit?: number;
    } = {},
  ) => apiClient.request<ListResult<TreatmentPlan>>("/treatment-plans", { query: { ...params } }),
  get: (id: string) => apiClient.request<TreatmentPlan>(`/treatment-plans/${id}`),
  create: (input: PlanInput) =>
    apiClient.request<TreatmentPlan>("/treatment-plans", { method: "POST", body: input }),
  update: (id: string, input: Partial<PlanInput>) =>
    apiClient.request<TreatmentPlan>(`/treatment-plans/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/treatment-plans/${id}`, { method: "DELETE" }),
};
