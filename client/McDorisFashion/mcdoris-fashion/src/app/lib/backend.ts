// One small helper for talking to the McDoris backend (the `server` app).
//
// - On the server (pages rendering) it calls API_URL directly, e.g. https://api-project.vercel.app/api/v1
// - In the browser it calls NEXT_PUBLIC_API_URL, normally "/api/v1" on the same domain
//   (src/proxy.ts forwards that to the backend).
// If neither is set the site runs in "preview mode" with sample data.

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string>;
  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

const isServer = typeof window === "undefined";

export function apiBase(): string | undefined {
  return isServer ? process.env.API_URL : process.env.NEXT_PUBLIC_API_URL;
}

export const BACKEND_CONNECTED = Boolean(process.env.NEXT_PUBLIC_API_URL);

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  /** Seconds to cache a public GET on the server. Omit for no caching. */
  revalidate?: number;
};

let csrfToken: string | null = null;

async function fetchCsrf(base: string): Promise<string> {
  const res = await fetch(`${base}/auth/csrf`, { credentials: "include", cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  const token: string = typeof data.csrfToken === "string" ? data.csrfToken : "";
  csrfToken = token;
  return token;
}

function friendly(status: number, code: string, message: string): string {
  if (status === 429) return "Too many tries. Please wait a moment and try again.";
  if (status >= 500) return "Something went wrong on our side. Please try again.";
  return message || "Something went wrong.";
}

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const base = apiBase();
  if (!base) throw new ApiError(0, "NOT_CONNECTED", "The store backend is not connected yet.");

  const method = opts.method ?? "GET";
  const qs = opts.query
    ? "?" +
      Object.entries(opts.query)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join("&")
    : "";
  const url = `${base}${path}${qs === "?" ? "" : qs}`;
  const changes = method !== "GET";

  async function send(): Promise<Response> {
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers["Content-Type"] = "application/json";
    if (changes && !isServer) {
      headers["x-csrf-token"] = csrfToken ?? (await fetchCsrf(base!));
    }
    return fetch(url, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      credentials: "include",
      ...(isServer && method === "GET" && opts.revalidate
        ? { next: { revalidate: opts.revalidate } }
        : { cache: "no-store" as const }),
    });
  }

  let res = await send();
  if (changes && !isServer && res.status === 403) {
    // The security token may have expired: get a fresh one and try once more.
    const peek = await res.clone().json().catch(() => ({}));
    if (String(peek?.error?.code ?? "").includes("CSRF")) {
      csrfToken = null;
      res = await send();
    }
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiError(res.status, e.code ?? "ERROR", friendly(res.status, e.code ?? "", e.message ?? ""), e.fields ?? {});
  }
  return data as T;
}

/** Cents (backend) to dollars (website). */
export const dollars = (cents: number) => Math.round(cents) / 100;
export const toCents = (d: number) => Math.round(d * 100);
