import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const envDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "";
  const rootDomain = (envDomain && !envDomain.includes("localhost"))
    ? envDomain
    : process.env.NODE_ENV === "production"
    ? "riwaq-academy.org"
    : "localhost:3000";

  const baseUrl = rootDomain.includes("localhost") ? `http://${rootDomain}` : `https://${rootDomain}`;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard/",
          "/admin/",
          "/account",
          "/requests",
          "/my-courses",
          "/api/",
          "/*/dashboard/",
          "/*/account",
          "/*/requests",
          "/*/my-courses",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
