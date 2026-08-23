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
    return trimmed;
  }

  // Determine base API / storage endpoint
  let base = process.env.NEXT_PUBLIC_STORAGE_BASE_URL;

  if (!base) {
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname;
      if (hostname.includes("riwaq-academy.org")) {
        base = "https://api.riwaq-academy.org";
      } else if (hostname.includes("nip.io")) {
        const nipHost = hostname.replace(/^(?:[a-zA-Z0-9-]+\.)*(nip\.io)$/, "$1");
        base = `https://api.${nipHost}`;
      } else if (process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes("localhost")) {
        base = process.env.NEXT_PUBLIC_API_URL;
      } else {
        base = "http://localhost:4000";
      }
    } else {
      // Server-Side Rendering (SSR)
      if (
        process.env.NEXT_PUBLIC_ROOT_DOMAIN?.includes("riwaq-academy.org") ||
        process.env.ROOT_DOMAIN?.includes("riwaq-academy.org") ||
        process.env.NODE_ENV === "production"
      ) {
        base = "https://api.riwaq-academy.org";
      } else {
        base = "http://localhost:4000";
      }
    }
  }

  let originBase = base.replace(/\/$/, "");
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

  // If already prefixed with bucket name
  if (cleanPath.startsWith("riwaq-storage-bucket/")) {
    return `${originBase}/${cleanPath}`;
  }

  // If path starts with uploads or local static assets
  if (cleanPath.startsWith("uploads/")) {
    return `${originBase}/${cleanPath}`;
  }

  return `${originBase}/${cleanPath}`;
};
