import { apiClient } from "@/lib/api/client";
import type { Gender, ListResult, Patient } from "@/lib/api/types";

export interface PatientInput {
  name: string;
  phone: string;
  birthDate?: string | null;
  gender: Gender;
  address?: string;
  job?: string;
}

export const patientsApi = {
  list: (
    params: {
      q?: string;
      limit?: number;
      specialistId?: string;
      sort?: "name-asc" | "name-desc";
    } = {},
  ) => apiClient.request<ListResult<Patient>>("/patients", { query: { ...params } }),
  get: (id: string) => apiClient.request<Patient>(`/patients/${id}`),
  create: (input: PatientInput) =>
    apiClient.request<Patient>("/patients", { method: "POST", body: input }),
  update: (id: string, input: Partial<PatientInput>) =>
    apiClient.request<Patient>(`/patients/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/patients/${id}`, { method: "DELETE" }),
};
