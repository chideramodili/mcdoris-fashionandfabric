import { NextRequest, NextResponse } from "next/server";

// Sends every /api/v1/... request from the browser on to the backend (the `server` app),
// and tells the backend the visitor's real address so its safety limits work per visitor.
// Set BACKEND_URL (e.g. https://mcdoris-api.vercel.app) and PROXY_SECRET (same value on both apps).
export function proxy(request: NextRequest) {
  const backend = process.env.BACKEND_URL;
  if (!backend) return NextResponse.next();

  const headers = new Headers(request.headers);
  // Never trust these two coming from outside.
  headers.delete("x-mcd-client-ip");
  headers.delete("x-mcd-proxy-secret");

  const secret = process.env.PROXY_SECRET;
  if (secret) {
    const ip = (request.headers.get("x-forwarded-for")?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "").trim();
    if (ip) headers.set("x-mcd-client-ip", ip);
    headers.set("x-mcd-proxy-secret", secret);
  }

  const target = new URL(request.nextUrl.pathname + request.nextUrl.search, backend);
  return NextResponse.rewrite(target, { request: { headers } });
}

export const config = { matcher: "/api/v1/:path*" };
