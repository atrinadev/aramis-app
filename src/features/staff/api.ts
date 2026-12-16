import { apiClient } from "@/lib/api/client";
import type { ActiveStatus, ListResult, StaffMember, UserRole } from "@/lib/api/types";

export interface StaffInput {
  name: string;
  jobTitle: string;
  phone: string;
  accessLevel: UserRole;
  status?: ActiveStatus;
  joinedAt?: string | null;
}

export const staffApi = {
  list: (params: { q?: string } = {}) =>
    apiClient.request<ListResult<StaffMember>>("/staff", { query: { ...params } }),
  get: (id: string) => apiClient.request<StaffMember>(`/staff/${id}`),
  create: (input: StaffInput) =>
    apiClient.request<StaffMember>("/staff", { method: "POST", body: input }),
  update: (id: string, input: Partial<StaffInput>) =>
    apiClient.request<StaffMember>(`/staff/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) => apiClient.request<{ ok: boolean }>(`/staff/${id}`, { method: "DELETE" }),
};
