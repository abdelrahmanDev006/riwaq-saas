import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createSSRHeaders } from "./ssrProxy";

export class ServerApiTemporaryError extends Error {
  constructor(public readonly status?: number, options?: ErrorOptions) {
    super("الخدمة غير متاحة مؤقتاً. يرجى المحاولة مرة أخرى.", options);
    this.name = "ServerApiTemporaryError";
  }
}

async function get<T>(path: string): Promise<T | null> {
  const base = process.env.INTERNAL_API_URL || "http://localhost:4000/api/v1";
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.replace(/\/$/, "")}${cleanPath}`);
  let cookieHeader = "";
  let visitorIP: string | null = null;
  try {
    const cookieStore = await cookies();
    const requestHeaders = await headers();
    cookieHeader = cookieStore.toString();
    visitorIP = requestHeaders.get("x-real-ip");
  } catch {
    // Static generation has no visitor request context.
  }
  const outgoing = createSSRHeaders("GET", url.pathname + url.search, visitorIP, Math.floor(Date.now()/1000), process.env.SSR_PROXY_SECRET);
  if (cookieHeader) outgoing.cookie = cookieHeader;
  try {
    const res = await fetch(url, { cache: "no-store", headers: outgoing, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new ServerApiTemporaryError(res.status);
    return await res.json() as T;
  } catch (error) {
    if (error instanceof ServerApiTemporaryError) throw error;
    throw new ServerApiTemporaryError(undefined, { cause: error });
  }
}

// React cache lasts for the current server render only. It also shares failures
// between metadata and page, without retaining per-user course data across requests.
export const serverApiGet = cache(get);
