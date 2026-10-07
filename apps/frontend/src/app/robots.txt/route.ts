import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const rawHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").toLowerCase();
  const host = rawHost.split(",")[0].trim();
  const hostname = host.split(":")[0];
  const envDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").toLowerCase();
  const rootHostname = envDomain.split(":")[0];
  const isLocal = hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1";
  const protocol = isLocal ? "http" : "https";

  let subdomain = "";
  if (isLocal && hostname.endsWith(".localhost")) {
    subdomain = hostname.slice(0, hostname.indexOf(".localhost"));
  } else if (!isLocal) {
    const parts = hostname.split(".");
    if (parts.length >= 3 && parts[0] !== "www" && parts[0] !== "api" && parts[0] !== "admin") {
      subdomain = parts[0];
    } else if (
      hostname.endsWith(`.${rootHostname}`) &&
      hostname !== rootHostname &&
      hostname !== `www.${rootHostname}`
    ) {
      subdomain = hostname.slice(0, hostname.indexOf(`.${rootHostname}`));
    }
  }

  const content =
    subdomain && subdomain !== "www" && subdomain !== "admin" && subdomain !== "api"
      ? [
          "User-agent: *",
          "Allow: /",
          "Disallow: /api/",
          "",
          `Sitemap: ${protocol}://${host}/sitemap.xml`,
          "",
        ].join("\n")
      : [
          "User-agent: *",
          "Allow: /",
          "Disallow: /api/",
          "",
          `Sitemap: ${protocol}://${isLocal ? host : rootHostname}/sitemap.xml`,
          "",
        ].join("\n");

  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
