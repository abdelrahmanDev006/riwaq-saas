import type { NextConfig } from "next";
import path from "node:path";

if (process.env.SSR_PROXY_SECRET && (Buffer.byteLength(process.env.SSR_PROXY_SECRET) < 32 || process.env.SSR_PROXY_SECRET === process.env.JWT_SECRET)) {
  throw new Error("SSR_PROXY_SECRET must be a dedicated secret of at least 32 bytes");
}

const isDevelopment = process.env.NODE_ENV !== "production";

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // React dev (webpack/Turbopack Fast Refresh) requires eval-based source
      // map reconstruction, so allow 'unsafe-eval' only in development. In
      // production the strict policy stays in place.
      `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""} https://accounts.google.com https://apis.google.com https://www.youtube.com https://s.ytimg.com`,
      "style-src 'self' 'unsafe-inline'",
      // In development, uploaded files (avatars, receipts) are served over
      // HTTP from the backend on localhost:4000, so img-src must allow it
      // (same as media-src below). In production everything is served over https:.
      `img-src 'self' data: blob: https: https://img.youtube.com https://i.ytimg.com${isDevelopment ? " http://localhost:* http://127.0.0.1:* http://*.localhost:*" : ""}`,
      // In development, lesson videos and uploads are served over HTTP from
      // the backend on localhost:4000, so media-src must allow it (same as
      // connect-src below). In production everything is served over https:.
      `media-src 'self' blob: https:${isDevelopment ? " http://localhost:* http://127.0.0.1:* http://*.localhost:*" : ""}`,
      "font-src 'self' https: data:",
      // In development the frontend (localhost:3000) calls the API on
      // localhost:4000, so it must be allowed in the CSP connect-src.
      `connect-src 'self' https:${isDevelopment ? " http://localhost:* ws://localhost:* http://*.localhost:* ws://*.localhost:*" : ""}`,
      "frame-src 'self' https://accounts.google.com https://www.youtube-nocookie.com https://www.youtube.com https://youtube.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: path.resolve(process.cwd(), "../.."),
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      ...(isDevelopment ? [{ protocol: "http" as const, hostname: "**" }] : []),
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
