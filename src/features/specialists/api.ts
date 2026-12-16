import { apiClient } from "@/lib/api/client";
import type { ActiveStatus, ListResult, Service, Specialist } from "@/lib/api/types";

export interface SpecialistInput {
  name: string;
  specialty: string;
  phone: string;
  licenseNo?: string;
  clinicSharePct?: number;
  status?: ActiveStatus;
}

export interface ServiceInput {
  title: string;
  durationMin: number;
  price: number;
  status?: ActiveStatus;
}

export const specialistsApi = {
  list: (params: { q?: string; limit?: number } = {}) =>
    apiClient.request<ListResult<Specialist>>("/specialists", { query: { ...params } }),
  get: (id: string) => apiClient.request<Specialist>(`/specialists/${id}`),
  create: (input: SpecialistInput) =>
    apiClient.request<Specialist>("/specialists", { method: "POST", body: input }),
  update: (id: string, input: Partial<SpecialistInput>) =>
    apiClient.request<Specialist>(`/specialists/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/specialists/${id}`, { method: "DELETE" }),

  services: (
    specialistId: string,
    params: { q?: string; status?: ActiveStatus; limit?: number } = {},
  ) =>
    apiClient.request<ListResult<Service>>(`/specialists/${specialistId}/services`, {
      query: { ...params },
    }),
  createService: (specialistId: string, input: ServiceInput) =>
    apiClient.request<Service>(`/specialists/${specialistId}/services`, {
      method: "POST",
      body: input,
    }),
  updateService: (id: string, input: Partial<ServiceInput>) =>
    apiClient.request<Service>(`/services/${id}`, { method: "PATCH", body: input }),
  removeService: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/services/${id}`, { method: "DELETE" }),
};
