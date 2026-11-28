const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");

// An empty base intentionally means same-origin. Next.js proxies /api/* to Express.
export const API_BASE_URL = configuredApiUrl || "";

export function apiUrl(endpoint: string): string {
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  if (!API_BASE_URL) return path;
  const normalizedPath = API_BASE_URL.endsWith("/api") && path.startsWith("/api/") ? path.slice(4) : path;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function backendOrigin(): string {
  if (API_BASE_URL) return new URL(API_BASE_URL).origin;
  return typeof window === "undefined" ? "" : window.location.origin;
}

export async function apiFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
  let response: Response;
  const url = apiUrl(endpoint);
  try {
    response = await fetch(url, { ...options, credentials: "include" });
  } catch {
    throw new Error("Unable to reach Loopline. Check that the frontend and backend servers are running.");
  }
  return response;
}
