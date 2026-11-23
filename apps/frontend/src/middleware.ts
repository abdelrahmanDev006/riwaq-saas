import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:jpg|jpeg|gif|png|svg|ico|webp|woff2?|css|js|mp4|webm|ogg|m4v|mp3|wav|pdf)$).*)",
  ],
};

const ROOT_PATHS = new Set([
  "",
  "admin",
  "admin-invite",
  "admin-recover",
  "dashboard",
  "login",
  "register",
  "pricing",
  "privacy",
  "terms",
  "refund",
  "payment-policy",
  "forgot-password",
  "reset-password",
  "payment-result",
  "design-system",
  "videos",
  "features",
  "how-it-works",
  "faq",
  "top-teachers",
]);

export default function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const rawHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").toLowerCase();
  const host = rawHost.split(",")[0].trim();
  const hostname = host.split(":")[0];
  const port = host.split(":")[1];
  const envDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").toLowerCase();
  const rootHostname = envDomain.split(":")[0];

  const isPublicHost = hostname === rootHostname || hostname === `www.${rootHostname}`;
  if (isPublicHost && /^\/admin(?:\/|$)/.test(url.pathname)) {
    return new NextResponse(null, { status: 404 });
  }

  if (process.env.NODE_ENV === "production" && hostname === `admin.${rootHostname}` &&
      /^\/admin(?:\/|$|-invite(?:\/|$)|-recover(?:\/|$))/.test(url.pathname)) {
    const nonce = btoa(crypto.randomUUID());
    const policy = [
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}'`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self'",
      "connect-src 'self' https:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; ");
    const headers = new Headers(req.headers);
    headers.set("Content-Security-Policy", policy);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", policy);
    response.headers.set("Cache-Control", "private, no-store");
    return applySeoHeaders(response, url.pathname);
  }

  // Pass through root SEO endpoints directly so Googlebot can crawl them on all subdomains
  if (
    url.pathname === "/robots.txt" ||
    url.pathname === "/sitemap.xml" ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.ico" ||
    url.pathname.startsWith("/icon") ||
    url.pathname.startsWith("/apple-") ||
    url.pathname === "/logo.jpg" ||
    url.pathname === "/logo.png"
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

  function applySeoHeaders(response: NextResponse, pathname: string): NextResponse {
    if (
      pathname.startsWith("/admin") ||
      pathname.includes("/dashboard") ||
      pathname.includes("/account") ||
      pathname.includes("/my-courses") ||
      pathname.includes("/requests") ||
      pathname.includes("/payment-result") ||
      pathname.includes("/lessons") ||
      pathname.includes("/support") ||
      pathname === "/forgot-password" ||
      pathname === "/reset-password"
    ) {
      response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    return response;
  }

  // Handle marketing anchor shortcuts on root domain
  if (!subdomain) {
    if (url.pathname === "/how-it-works") {
      return NextResponse.redirect(new URL("/#how-it-works", req.url), 302);
    }
    if (url.pathname === "/features") {
      return NextResponse.redirect(new URL("/#features", req.url), 302);
    }
    if (url.pathname === "/faq") {
      return NextResponse.redirect(new URL("/#faq", req.url), 302);
    }
    if (url.pathname === "/top-teachers") {
      return NextResponse.redirect(new URL("/#top-teachers", req.url), 302);
    }
  }

  // If on a tenant subdomain, rewrite internally to /[subdomain]/...
  if (subdomain && subdomain !== "www" && subdomain !== "admin" && subdomain !== "api") {
    if (url.pathname.startsWith(`/${subdomain}`)) {
      return applySeoHeaders(NextResponse.next(), url.pathname);
    }
    return applySeoHeaders(
      NextResponse.rewrite(new URL(`/${subdomain}${url.pathname}${url.search}`, req.url)),
      url.pathname
    );
  }

  // If on root domain, redirect any direct tenant path access to dedicated subdomain to preserve isolation
  const firstSegment = url.pathname.split("/")[1] || "";
  if (firstSegment && !ROOT_PATHS.has(firstSegment)) {
    const restOfPath = url.pathname.replace(`/${firstSegment}`, "") || "/";
    const protocol = isLocal ? "http" : "https";
    const targetHost = isLocal
      ? `${firstSegment}.localhost${port ? `:${port}` : ""}`
      : `${firstSegment}.${rootHostname}`;
    const targetUrl = new URL(`${protocol}://${targetHost}${restOfPath}${url.search}`);
    return NextResponse.redirect(targetUrl, 301);
  }

  return applySeoHeaders(NextResponse.next(), url.pathname);
}
