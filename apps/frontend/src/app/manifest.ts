import { MetadataRoute } from "next";
import { BRAND_ASSET_VERSION } from "@/lib/platformMetadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "رواق | Riwaq Academy",
    short_name: "رِواق",
    description: "إنشاء الأكاديميات وإدارة الكورسات والطلاب والاختبارات",
    start_url: "/",
    scope: "/",
    id: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#2563EB",
    icons: [
      {
        src: `/icon-192.png?v=${BRAND_ASSET_VERSION}`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/icon-512.png?v=${BRAND_ASSET_VERSION}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `/icon-maskable-192.png?v=${BRAND_ASSET_VERSION}`,
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: `/icon-maskable-512.png?v=${BRAND_ASSET_VERSION}`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
