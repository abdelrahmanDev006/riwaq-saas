import { MetadataRoute } from "next";
import { serverApiGet } from "../lib/serverApi";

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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const envDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "";
  const rootDomain = (envDomain && !envDomain.includes("localhost"))
    ? envDomain
    : process.env.NODE_ENV === "production"
    ? "riwaq-academy.org"
    : "localhost:3000";

  const isLocal = rootDomain.includes("localhost");
  const protocol = isLocal ? "http://" : "https://";

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${protocol}${rootDomain}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${protocol}${rootDomain}/pricing`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${protocol}${rootDomain}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${protocol}${rootDomain}/register`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];

  try {
    const data = await serverApiGet<{ tenants: SitemapTenant[] }>("/public/sitemap-data");
    if (data?.tenants && Array.isArray(data.tenants)) {
      for (const tenant of data.tenants) {
        const tenantUrl = `${protocol}${tenant.subdomain}.${rootDomain}`;

        // Academy Landing Page
        entries.push({
          url: tenantUrl,
          lastModified: tenant.updatedAt ? new Date(tenant.updatedAt) : new Date(),
          changeFrequency: "daily",
          priority: 0.9,
        });

        // Individual Published Courses
        if (Array.isArray(tenant.courses)) {
          for (const course of tenant.courses) {
            entries.push({
              url: `${tenantUrl}/courses/${course.id}`,
              lastModified: course.updatedAt ? new Date(course.updatedAt) : new Date(),
              changeFrequency: "weekly",
              priority: 0.8,
            });
          }
        }
      }
    }
  } catch {
    // Return base static entries if backend is unreachable during static build
  }

  return entries;
}
