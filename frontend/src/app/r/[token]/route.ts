import { NextResponse, type NextRequest } from "next/server";

const backendInternalUrl = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

export async function GET(_request: NextRequest, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const response = await fetch(`${backendInternalUrl}/api/campaign-tracking/${encodeURIComponent(token)}`, {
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
