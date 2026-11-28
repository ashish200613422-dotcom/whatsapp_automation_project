import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import type { AuthenticatedUser } from "../context/AuthenticatedUserContext";

export async function AuthenticatedWorkspace({
  children,
}: {
  children: (user: AuthenticatedUser) => ReactNode;
}) {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) redirect("/login");

  const configuredApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  const apiOrigin = configuredApiUrl
    ? new URL(configuredApiUrl).origin
    : (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

  const response = await fetch(`${apiOrigin}/api/auth/me`, {
    headers: { Cookie: `access_token=${encodeURIComponent(token)}` },
    cache: "no-store",
  });

  if (response.status === 401 || response.status === 403) redirect("/login");
  if (!response.ok) {
    throw new Error(`Unable to verify workspace session (${response.status}).`);
  }

  const result = (await response.json()) as { user?: AuthenticatedUser };
  if (!result.user) redirect("/login");

  return children(result.user);
}
