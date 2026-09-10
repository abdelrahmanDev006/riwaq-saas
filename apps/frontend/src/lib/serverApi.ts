export async function serverApiGet<T>(path: string): Promise<T | null> {
  const baseUrls = [
    process.env.INTERNAL_API_URL,
    "http://riwaq-backend:4000/api/v1",
    process.env.NEXT_PUBLIC_API_URL,
    "http://localhost:4000/api/v1",
  ].filter(Boolean) as string[];

  const cleanPath = path.startsWith("/") ? path : `/${path}`;

  for (const baseUrl of baseUrls) {
    try {
      const cleanBase = baseUrl.replace(/\/$/, "");
      const res = await fetch(`${cleanBase}${cleanPath}`, {
        cache: "no-store",
        // Bound server-side rendering so a hung backend cannot block the page.
        signal: AbortSignal.timeout(8000),
      });

      if (res.status === 404) return null;
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch {
      // Try next base URL candidate
      continue;
    }
  }

  return null;
}
