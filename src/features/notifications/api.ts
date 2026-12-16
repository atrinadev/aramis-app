import { apiClient } from "@/lib/api/client";
import type { ListResult, Notification } from "@/lib/api/types";

export const notificationsApi = {
  list: () => apiClient.request<ListResult<Notification>>("/notifications"),
  markRead: (id: string) =>
    apiClient.request<Notification>(`/notifications/${id}/read`, { method: "PATCH" }),
};
