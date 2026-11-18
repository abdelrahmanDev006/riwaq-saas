/**
 * Resolves an avatar, receipt, course thumbnail, or general storage file URL
 * to an absolute, publicly-accessible URL.
 * Works consistently in both Server-Side Rendering (SSR) and Client Components.
 */
export const resolveStorageUrl = (url?: string | null): string | null => {
  if (!url || typeof url !== "string") return null;

  const trimmed = url.trim();
  if (!trimmed) return null;

  // Already a full HTTP(S) or data URL (e.g. Google avatar, external CDN)
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) {
    if (trimmed.includes("googleusercontent.com")) {
      if (/=s\d+(-c)?/.test(trimmed)) {
        return trimmed.replace(/=s\d+(-c)?/, "=s500-c");
      }
      return `${trimmed}=s500-c`;
    }
    return trimmed;
  }

  // Determine base API / storage endpoint
  let base = process.env.NEXT_PUBLIC_STORAGE_BASE_URL;

  if (!base) {
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname;
      if (hostname !== "localhost" && hostname !== "127.0.0.1" && !hostname.endsWith(".localhost")) {
        const parts = hostname.split(".");
        const rootDomain = parts.length > 2 ? parts.slice(-2).join(".") : hostname;
        base = `https://api.${rootDomain}`;
      } else if (process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes("localhost")) {
        base = process.env.NEXT_PUBLIC_API_URL;
      } else {
        const envApi = process.env.NEXT_PUBLIC_API_URL?.replace(/\/api(?:\/v1)?$/i, "");
        base = envApi && !envApi.includes("localhost") ? envApi : "http://localhost:4000";
      }
    } else {
      // Server-Side Rendering (SSR)
      const rootDomain = (
        process.env.NEXT_PUBLIC_ROOT_DOMAIN ||
        process.env.ROOT_DOMAIN ||
        ""
      ).split(":")[0];
      if (rootDomain) {
        base = `https://api.${rootDomain}`;
      } else if (process.env.NODE_ENV === "production") {
        base = "https://api.riwaq-academy.org";
      } else {
        base = "http://localhost:4000";
      }
    }
  }

  let originBase = (base || "http://localhost:4000").replace(/\/$/, "");
  // Strip API path suffixes if accidentally included in base URL
  originBase = originBase.replace(/\/api(?:\/v1)?$/i, "");
  if (originBase.endsWith("/riwaq-storage-bucket")) {
    originBase = originBase.slice(0, -"/riwaq-storage-bucket".length);
  }
  if (originBase.endsWith("/uploads")) {
    originBase = originBase.slice(0, -"/uploads".length);
  }

  const cleanPath = trimmed.replace(/^\/+/, "");

  // If object key is inside MinIO bucket (e.g., "tenants/..." or "platform/...")
  if (cleanPath.startsWith("tenants/") || cleanPath.startsWith("platform/")) {
    return `${originBase}/riwaq-storage-bucket/${cleanPath}`;
  }

  // Local fallback disk upload
  return `${originBase}/uploads/${cleanPath}`;
};
