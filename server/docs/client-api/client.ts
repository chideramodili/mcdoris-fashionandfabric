import type { Endpoint, Endpoints } from "./types.generated";

/** Every failed call throws this. `fields` (when present) maps a form field to its message, e.g. { email: "Invalid email" }. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
    public retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

export interface ApiConfig {
  /** Where the API lives. Default "/api/v1" (same domain as the website). */
  baseUrl: string;
  /** Language for names/descriptions in responses. Default "en". */
  lang: "en" | "es";
  /** Swap in another fetch (tests, server-side rendering). */
  fetch?: typeof fetch;
}
const config: ApiConfig = { baseUrl: "/api/v1", lang: "en" };
export function configureApi(next: Partial<ApiConfig>): void {
  Object.assign(config, next);
}

type NoNever<T, K extends string> = [T] extends [never] ? {} : { [P in K]: T };
type Opts<E extends Endpoint> = NoNever<Endpoints[E]["params"], "params"> &
  NoNever<Endpoints[E]["body"], "body"> & {
    query?: Endpoints[E]["query"];
    signal?: AbortSignal;
  };
type RequiredKeys<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? never : K }[keyof T];
type CallArgs<E extends Endpoint> = [RequiredKeys<Opts<E>>] extends [never] ? [opts?: Opts<E>] : [opts: Opts<E>];

// ---- CSRF: the server wants a token on every write. We fetch it once and refresh it if the server says it is stale. ----
let csrfToken: string | null = null;
let csrfPending: Promise<string> | null = null;
async function getCsrf(force = false): Promise<string> {
  if (!force && csrfToken) return csrfToken;
  csrfPending ??= (async () => {
    const res = await (config.fetch ?? fetch)(`${config.baseUrl}/auth/csrf`, { credentials: "include" });
    if (!res.ok) throw new ApiError(res.status, "CSRF_UNAVAILABLE", "Could not start a secure session.");
    csrfToken = ((await res.json()) as { csrfToken: string }).csrfToken;
    return csrfToken;
  })().finally(() => {
    csrfPending = null;
  });
  return csrfPending;
}

function buildUrl(path: string, params: Record<string, string> | undefined, query: Record<string, unknown> | undefined): string {
  const filled = path.replace(/:(\w+)/g, (_, k: string) => {
    const v = params?.[k];
    if (v === undefined) throw new Error(`Missing path parameter "${k}" for ${path}`);
    return encodeURIComponent(v);
  });
  const qs = new URLSearchParams();
  qs.set("lang", config.lang);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  return `${config.baseUrl}${filled}?${qs}`;
}

async function send(method: string, url: string, body: unknown, signal: AbortSignal | undefined, retried = false): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && method !== "HEAD") headers["X-CSRF-Token"] = await getCsrf();
  let res: Response;
  try {
    res = await (config.fetch ?? fetch)(url, { method, headers, credentials: "include", signal, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "NETWORK_ERROR", "Could not reach the server. Check your connection and try again.");
  }
  if (res.status === 403 && !retried && method !== "GET") {
    const peek = (await res.clone().json().catch(() => null)) as { error?: { code?: string } } | null;
    if (peek?.error?.code === "CSRF_FAILED") {
      await getCsrf(true);
      return send(method, url, body, signal, true);
    }
  }
  return res;
}

/**
 * Call any endpoint. The first argument is "METHOD /path" exactly as in docs/API_REFERENCE.md; the editor then
 * suggests (and checks) the path parameters, query, body and the response type.
 *
 *   const cart = await call("POST /cart/items", { body: { productId, quantity: 2 } });
 *   const p = await call("GET /products/:slug", { params: { slug: "mika-white-110" } });
 */
export async function call<E extends Endpoint>(endpoint: E, ...args: CallArgs<E>): Promise<Endpoints[E]["response"]> {
  const [method, path] = endpoint.split(" ") as [string, string];
  const o = (args[0] ?? {}) as { params?: Record<string, string>; query?: Record<string, unknown>; body?: unknown; signal?: AbortSignal };
  const res = await send(method, buildUrl(path, o.params, o.query), o.body, o.signal);
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null;
    const retry = Number(res.headers.get("Retry-After")) || undefined;
    throw new ApiError(res.status, data?.error?.code ?? "UNKNOWN", data?.error?.message ?? "Something went wrong. Please try again.", data?.error?.fields, retry);
  }
  if (res.status === 204) return undefined as never;
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("application/json")) return (await res.json()) as never;
  return (await res.blob()) as never; // CSV downloads
}
