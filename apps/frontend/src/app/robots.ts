import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org";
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
