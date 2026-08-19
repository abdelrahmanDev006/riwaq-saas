import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:jpg|jpeg|gif|png|svg|ico|webp|woff2?|css|js)$).*)",
  ],
};

export default function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const host = (req.headers.get("host") || req.headers.get("x-forwarded-host") || "").toLowerCase();
  const hostname = host.split(":")[0];
  const envDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").toLowerCase();
  const rootHostname = envDomain.split(":")[0];

  // Pass through root SEO endpoints directly so Googlebot can crawl them on all subdomains
  if (
    url.pathname === "/robots.txt" ||
    url.pathname === "/sitemap.xml" ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/favicon.ico" ||
    url.pathname.startsWith("/icon") ||
    url.pathname.startsWith("/apple-")
  ) {
    return NextResponse.next();
  }

  const isLocal = hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1";

  let subdomain = "";

  if (isLocal && hostname.endsWith(".localhost")) {
    subdomain = hostname.slice(0, hostname.indexOf(".localhost"));
  } else if (!isLocal) {
    const parts = hostname.split(".");
    // e.g. abdelrahman.riwaq-academy.org (3 parts or more)
    if (parts.length >= 3) {
      const candidate = parts[0];
      if (candidate !== "www" && candidate !== "api" && candidate !== "admin") {
        subdomain = candidate;
      }
    } else if (
      hostname.endsWith(`.${rootHostname}`) &&
      hostname !== rootHostname &&
      hostname !== `www.${rootHostname}`
    ) {
      subdomain = hostname.slice(0, hostname.indexOf(`.${rootHostname}`));
    }
  }

  if (subdomain && subdomain !== "www" && subdomain !== "admin" && subdomain !== "api") {
    return NextResponse.rewrite(new URL(`/${subdomain}${url.pathname}${url.search}`, req.url));
  }

  return NextResponse.next();
}
