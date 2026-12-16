import { apiClient } from "@/lib/api/client";
import type { ListResult, Room, RoomStatus, RoomUsage } from "@/lib/api/types";

export interface RoomInput {
  name: string;
  capacity: number;
  usage: string;
  status?: RoomStatus;
}

export const roomsApi = {
  list: (params: { q?: string; limit?: number } = {}) =>
    apiClient.request<ListResult<Room>>("/rooms", { query: { ...params } }),
  usage: () => apiClient.request<ListResult<RoomUsage>>("/rooms/usage"),
  get: (id: string) => apiClient.request<Room>(`/rooms/${id}`),
  create: (input: RoomInput) => apiClient.request<Room>("/rooms", { method: "POST", body: input }),
  update: (id: string, input: Partial<RoomInput>) =>
    apiClient.request<Room>(`/rooms/${id}`, { method: "PATCH", body: input }),
  remove: (id: string) => apiClient.request<{ ok: boolean }>(`/rooms/${id}`, { method: "DELETE" }),
};
