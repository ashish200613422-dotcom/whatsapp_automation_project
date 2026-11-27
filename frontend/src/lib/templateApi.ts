import {
  Template,
  CreateTemplatePayload,
} from "@/types/template";
import { apiFetch } from "./apiUrl";

export type WhatsAppBusinessAccount = { wabaId: string; phoneNumberId: string; displayPhoneNumber?: string; businessName?: string };

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await apiFetch(endpoint, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      result.message || result.error || "Something went wrong"
    );
  }

  return result;
}

export async function getTemplates(wabaId?: string): Promise<Template[]> {
  const query = wabaId ? `?wabaId=${encodeURIComponent(wabaId)}` : "";
  const result = await request<{ success: boolean; data?: { templates?: Template[] } }>(`/api/templates${query}`);
  return result.data?.templates || [];
}

export async function getConnectedWhatsAppAccounts(): Promise<WhatsAppBusinessAccount[]> {
  const result = await request<{ accounts?: WhatsAppBusinessAccount[] }>("/api/whatsapp/accounts");
  return result.accounts || [];
}

export async function createTemplate(
  payload: CreateTemplatePayload
) {
  return request("/api/templates", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteTemplate(id: string) {
  return request(`/api/templates/${id}`, {
    method: "DELETE",
  });
}

export async function updateTemplate(id: string, payload: { category: string; components: Template["components"] }) {
  return request(`/api/templates/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export async function uploadTemplateMediaSample(file: File, wabaId: string, format: "IMAGE" | "VIDEO" | "DOCUMENT") {
  const form = new FormData();
  form.append("file", file);
  form.append("wabaId", wabaId);
  form.append("format", format);
  return request<{ success: boolean; data: { handle: string } }>("/api/templates/media-sample", { method: "POST", body: form });
}
