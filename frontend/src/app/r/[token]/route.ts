import { NextResponse, type NextRequest } from "next/server";

import { apiUrl } from "@/lib/apiUrl";

export async function GET(_request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const response = await fetch(apiUrl(`/api/campaign-tracking/${encodeURIComponent(token)}`), {
    cache: "no-store",
    redirect: "manual",
  }).catch(() => null);

  const destination = response?.headers.get("location");
  if (response?.status === 302 && destination) {
    return NextResponse.redirect(destination, { status: 302 });
  }
  if (response?.status === 404) return new Response("Link not found", { status: 404 });
  return new Response("Tracking link is temporarily unavailable", { status: 503 });
}
