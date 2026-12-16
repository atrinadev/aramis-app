import { apiClient } from "@/lib/api/client";
import type {
  ContactGroup,
  ListResult,
  SmsAutomation,
  SmsMessage,
  SmsRecurrence,
  SmsTemplateCategory,
} from "@/lib/api/types";

export interface SmsInput {
  recipient: string;
  text: string;
  recipientsCount: number;
}

export interface ContactGroupInput {
  name: string;
  patientIds: string[];
}

export interface SmsAutomationInput {
  title: string;
  text: string;
  category: SmsTemplateCategory;
  audience: string;
  recurrence: SmsRecurrence | null;
  enabled?: boolean;
}

export const smsApi = {
  list: (params: { q?: string } = {}) =>
    apiClient.request<ListResult<SmsMessage>>("/sms-messages", { query: { ...params } }),
  send: (input: SmsInput) =>
    apiClient.request<SmsMessage>("/sms-messages", { method: "POST", body: input }),

  groups: (params: { q?: string; limit?: number } = {}) =>
    apiClient.request<ListResult<ContactGroup>>("/contact-groups", { query: { ...params } }),
  createGroup: (input: ContactGroupInput) =>
    apiClient.request<ContactGroup>("/contact-groups", { method: "POST", body: input }),
  removeGroup: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/contact-groups/${id}`, { method: "DELETE" }),

  automations: () => apiClient.request<ListResult<SmsAutomation>>("/sms-automations"),
  createAutomation: (input: SmsAutomationInput) =>
    apiClient.request<SmsAutomation>("/sms-automations", { method: "POST", body: input }),
  updateAutomation: (id: string, input: Partial<SmsAutomationInput>) =>
    apiClient.request<SmsAutomation>(`/sms-automations/${id}`, {
      method: "PATCH",
      body: input,
    }),
  removeAutomation: (id: string) =>
    apiClient.request<{ ok: boolean }>(`/sms-automations/${id}`, { method: "DELETE" }),
};
