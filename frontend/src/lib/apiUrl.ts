const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

export const API_BASE_URL = configuredApiUrl || (process.env.NODE_ENV === "development" ? "http://localhost:5000" : "");

export function apiUrl(endpoint: string): string {
  if (!API_BASE_URL) {
    throw new Error("NEXT_PUBLIC_API_URL is required for production API requests.");
  }
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const normalizedPath = API_BASE_URL.endsWith("/api") && path.startsWith("/api/") ? path.slice(4) : path;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function backendOrigin(): string {
  if (!API_BASE_URL) throw new Error("NEXT_PUBLIC_API_URL is required for production API requests.");
  return new URL(API_BASE_URL).origin;
}

export async function apiFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
  let response: Response;
  const url = apiUrl(endpoint);
  try {
    response = await fetch(url, { ...options, credentials: "include" });
  } catch {
    throw new Error(`Unable to reach the Loopline backend at ${API_BASE_URL}. Check that the backend is running and NEXT_PUBLIC_API_URL is correct.`);
  }
  return response;
}
