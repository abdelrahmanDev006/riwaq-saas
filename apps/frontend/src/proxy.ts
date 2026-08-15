import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:jpg|jpeg|gif|png|svg|ico|webp|woff2?|css|js)$).*)",
  ],
};

export default function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const host = (req.headers.get("host") || "riwaq.com").toLowerCase();
  const hostname = host.split(":")[0];
  const envDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq.com").toLowerCase();
  const rootHostname = envDomain.split(":")[0];

  const isLocal = hostname === "localhost" || hostname.endsWith(".localhost");
  const rootDomain = isLocal ? "localhost" : rootHostname;
  const isSubdomain = hostname !== rootDomain && hostname !== `www.${rootDomain}`;

  if (isSubdomain) {
    const suffix = `.${rootDomain}`;
    const subdomain = hostname.endsWith(suffix) ? hostname.slice(0, -suffix.length) : hostname;
    return NextResponse.rewrite(new URL(`/${subdomain}${url.pathname}`, req.url));
  }

  return NextResponse.next();
}
