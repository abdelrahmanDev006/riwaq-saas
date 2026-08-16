import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:jpg|jpeg|gif|png|svg|ico|webp|woff2?|css|js)$).*)",
  ],
};

export default function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const host = (req.headers.get("host") || "").toLowerCase();
  const hostname = host.split(":")[0];
  const envDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq.com").toLowerCase();
  const rootHostname = envDomain.split(":")[0];

  const isLocal = hostname === "localhost" || hostname.endsWith(".localhost");
  const rootDomain = isLocal ? "localhost" : rootHostname;

  // Only rewrite if the hostname is a REAL subdomain of our root domain.
  // For localhost: academy.localhost → rewrite to /academy/...
  // For production: academy.riwaq.com → rewrite to /academy/...
  // Railway/Vercel/other deployment URLs are NOT rewritten.
  let subdomain = "";

  if (isLocal && hostname.endsWith(".localhost")) {
    subdomain = hostname.slice(0, hostname.indexOf(".localhost"));
  } else if (
    !isLocal &&
    hostname.endsWith(`.${rootDomain}`) &&
    hostname !== rootDomain &&
    hostname !== `www.${rootDomain}`
  ) {
    subdomain = hostname.slice(0, hostname.indexOf(`.${rootDomain}`));
  }

  if (subdomain && subdomain !== "www" && subdomain !== "admin") {
    return NextResponse.rewrite(new URL(`/${subdomain}${url.pathname}`, req.url));
  }

  return NextResponse.next();
}
