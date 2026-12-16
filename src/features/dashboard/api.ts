import { apiClient } from "@/lib/api/client";
import type { DashboardSummary } from "@/lib/api/types";

export const dashboardApi = {
  summary: () => apiClient.request<DashboardSummary>("/dashboard/summary"),
};
