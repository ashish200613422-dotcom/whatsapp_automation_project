import { apiFetch } from "./apiUrl";

export async function apiRequest(
  endpoint: string,
  options: RequestInit = {}
) {
  const response = await apiFetch(endpoint, {
    ...options,

    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),

      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type") || "";

  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    throw new Error(
      typeof data === "object" && data?.message
        ? data.message
        : "Something went wrong"
    );
  }

  return data;
}
