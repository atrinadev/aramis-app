import { apiClient } from "@/lib/api/client";
import type { ClinicAdmin, ListResult, UserRole } from "@/lib/api/types";

export interface AdminInput {
  name: string;
  phone: string;
  role: Extract<UserRole, "clinic-admin" | "finance">;
  status?: "active" | "inactive";
}

export const adminsApi = {
  list: () => apiClient.request<ListResult<ClinicAdmin>>("/admins"),
  get: (id: string) => apiClient.request<ClinicAdmin>(`/admins/${id}`),
  create: (input: AdminInput) =>
    apiClient.request<ClinicAdmin>("/admins", { method: "POST", body: input }),
  update: (id: string, input: Partial<AdminInput>) =>
    apiClient.request<ClinicAdmin>(`/admins/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) => apiClient.request<{ ok: boolean }>(`/admins/${id}`, { method: "DELETE" }),
};
