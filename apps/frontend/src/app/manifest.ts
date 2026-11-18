import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "منصة رِواق التعليمية",
    short_name: "رِواق",
    description: "صرح الأكاديميات الذكية للمحاضرين والمعلمين",
    start_url: "/",
    scope: "/",
    id: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#2563EB",
    icons: [
      {
        src: "/brand/riwaq-wordmark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
