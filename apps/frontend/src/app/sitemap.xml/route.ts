import { NextRequest, NextResponse } from "next/server";
import { serverApiGet } from "@/lib/serverApi";

interface SitemapTenant {
  name: string;
  subdomain: string;
  updatedAt?: string;
  courses: {
    id: string;
    title: string;
    updatedAt?: string;
  }[];
}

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

  const urls: { loc: string; lastmod?: string; changefreq: string; priority: string }[] = [];
  const modifiedAt = (value?: string) => value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : undefined;
  const escapeXml = (value: string) => value.replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[ch]!));

  if (subdomain && subdomain !== "www" && subdomain !== "admin" && subdomain !== "api") {
    // 1. Specific Teacher Subdomain Sitemap
    try {
      const data = await serverApiGet<{ tenants: SitemapTenant[] }>(`/public/sitemap-data?subdomain=${encodeURIComponent(subdomain)}`);
      const tenant = data?.tenants?.[0];
      if (tenant) {
        const tenantUrl = `${protocol}://${host}`;
        const lastMod = modifiedAt(tenant.updatedAt);

        urls.push({
          loc: `${tenantUrl}`,
          lastmod: lastMod,
          changefreq: "daily",
          priority: "1.0",
        });

        if (Array.isArray(tenant.courses)) {
          for (const course of tenant.courses) {
            urls.push({
              loc: `${tenantUrl}/courses/${course.id}`,
              lastmod: modifiedAt(course.updatedAt) || lastMod,
              changefreq: "weekly",
              priority: "0.8",
            });
          }
        }
      } else {
        return new NextResponse("Tenant not found", { status: 404 });
      }
    } catch {
      return new NextResponse("Service temporarily unavailable", { status: 503, headers: { "Retry-After": "30", "Cache-Control": "no-store" } });
    }
  } else {
    // 2. Root Platform Sitemap
    const targetRoot = isLocal ? host : rootHostname;
    // These dates track actual public content/metadata releases, not request time.
    for (const [path, lastmod] of [
      ["", "2026-10-10T00:00:00.000Z"],
      ["/pricing", "2026-10-10T00:00:00.000Z"],
      ["/terms", "2026-10-08T00:00:00.000Z"],
      ["/privacy", "2026-10-08T00:00:00.000Z"],
      ["/refund", "2026-10-08T00:00:00.000Z"],
    ]) urls.push({loc:`${protocol}://${targetRoot}${path}`,lastmod,changefreq:path ? "weekly" : "daily",priority:path ? "0.8" : "1.0"});

    // Root platform sitemap strictly contains root domain public URLs
    // Teacher academies have their own isolated sitemaps at https://[subdomain].riwaq-academy.org/sitemap.xml
    // to strictly adhere to sitemap same-host validation rules and prevent GSC 'URL not allowed' errors.
  }

  const xmlContent = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...urls.map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""}\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    ),
    `</urlset>`,
  ].join("\n");

  return new NextResponse(xmlContent, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
