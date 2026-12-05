import type { Routes, ApiError } from "@shared";
import { API_URL, USE_MOCKS } from "../config";
import { mockRequest } from "../api/mock/router";
import { HttpError } from "./httpError";
import { isMissingRoute, useMissing } from "./missing";
import { markServerDown } from "../stores/server";

export { HttpError };

type RouteKey = keyof Routes;
type Method<K> = K extends `${infer M} ${string}` ? M : never;
type PathOf<K> = K extends `${string} ${infer P}` ? P : never;
type BodyOf<K extends RouteKey> = Routes[K] extends { body: infer B } ? B : never;
type QueryOf<K extends RouteKey> = Routes[K] extends { query: infer Q } ? Q : never;
export type ResOf<K extends RouteKey> = Routes[K] extends { res: infer R } ? R : never;

let tokenGetter: () => string | null = () => null;
let onUnauthorized: () => void = () => {};
let refresher: () => Promise<string | null> = async () => null;
/**
 * Wire the client to the session store. `refresh` performs the single-flight POST /v1/auth/refresh
 * and resolves the new access token, or null when the session is gone.
 */
export function configureApi(opts: {
  getToken: () => string | null;
  onUnauthorized: () => void;
  refresh?: () => Promise<string | null>;
}) {
  tokenGetter = opts.getToken;
  onUnauthorized = opts.onUnauthorized;
  if (opts.refresh) refresher = opts.refresh;
}

export interface CallOpts<K extends RouteKey> {
  params?: Record<string, string>;
  query?: QueryOf<K> | Record<string, string | number | undefined>;
  body?: BodyOf<K>;
  signal?: AbortSignal;
}

interface RawOpts {
  params?: Record<string, string>;
  query?: Record<string, unknown>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Typed REST call against the shared Routes contract. */
export async function api<K extends RouteKey>(route: K, opts: CallOpts<K> = {}): Promise<ResOf<K>> {
  const [method, rawPath] = (route as string).split(" ") as [Method<K>, PathOf<K>];
  return request(method, rawPath, opts as RawOpts).catch((e) => {
    if (isMissingRoute(e)) useMissing.getState().mark(route as string);
    throw e;
  }) as Promise<ResOf<K>>;
}

/** Untyped call for API extras not (yet) in the shared Routes map. */
export function apiRaw<T>(route: string, opts: RawOpts = {}): Promise<T> {
  const [method, path] = route.split(" ");
  return request(method, path, opts).catch((e) => {
    if (isMissingRoute(e)) useMissing.getState().mark(route);
    throw e;
  }) as Promise<T>;
}

/** Auth calls that must never trigger a refresh-and-retry (they are how you get a token). */
const NO_RETRY = /^\/v1\/auth\/(login|signup|refresh|logout|verify|password\/(forgot|reset))\b/;

async function request(method: string, rawPath: string, opts: RawOpts): Promise<unknown> {
  let path: string = rawPath;
  for (const [k, v] of Object.entries(opts.params ?? {})) path = path.replace(`:${k}`, encodeURIComponent(v));
  if (opts.query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(opts.query)) {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    }
    const s = qs.toString();
    if (s) path += `?${s}`;
  }
  return withRefresh(path, tokenGetter(), (t) => send(method, path, opts, t), refresher, onUnauthorized);
}

/**
 * On a 401 with a token: one refresh (callers share it, see refreshSession), then retry once.
 * No new token, or a second 401, signs out. Exported for tests.
 */
export async function withRefresh<T>(
  path: string,
  token: string | null,
  call: (token: string | null) => Promise<T>,
  refresh: () => Promise<string | null>,
  signOut: () => void,
): Promise<T> {
  try {
    return await call(token);
  } catch (e) {
    if (!(e instanceof HttpError) || e.status !== 401 || !token || NO_RETRY.test(path)) throw e;
    const next = await refresh();
    if (!next) {
      signOut();
      throw e;
    }
    try {
      return await call(next);
    } catch (e2) {
      if (e2 instanceof HttpError && e2.status === 401) signOut();
      throw e2;
    }
  }
}

async function send(method: string, path: string, opts: RawOpts, token: string | null): Promise<unknown> {
  // Demo sandbox: every call is answered from the in-memory database, same contract.
  if (USE_MOCKS) {
    try {
      return await mockRequest(method, path, { body: opts.body });
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw new HttpError(500, "mock_error", (e as Error).message || "Mock request failed");
    }
  }

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined && method !== "GET") {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body, signal: opts.signal, credentials: "include" });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    markServerDown(`Can't connect to ${API_URL}`);
    throw new HttpError(0, "network", "Can't reach the server. Check your connection and try again.");
  }
  if (!res.ok) {
    let err: Partial<ApiError> = {};
    try {
      err = await res.json();
    } catch {
      /* ignore */
    }
    const retryAfter = Number(res.headers.get("retry-after") ?? "");
    throw new HttpError(
      res.status,
      err.error ?? "http_error",
      err.message ?? `Request failed (${res.status})`,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    );
  }
  if (res.status === 204 || res.headers.get("content-length") === "0") return undefined;
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) return await res.json();
  return await res.blob();
}

export function errorMessage(e: unknown): string {
  if (e instanceof HttpError) return e.message;
  if (e instanceof Error) return e.message;
  return "Something went wrong. Try again.";
}
