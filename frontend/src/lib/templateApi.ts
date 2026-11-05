import {
  Template,
  CreateTemplatePayload,
} from "@/types/template";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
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

export async function getTemplates(): Promise<Template[]> {
  const result: any = await request("/api/templates");

  return (
    result.templates ||
    result.data?.templates ||
    result.data ||
    []
  );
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