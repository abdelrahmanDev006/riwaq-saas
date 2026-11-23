export const MAX_ACADEMY_AVATAR_BYTES = 5 * 1024 * 1024;
export const ACADEMY_AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

export function getAcademyAvatarSource(value: string | null | undefined, tenantId: string): URL | null {
  const raw = value?.trim();
  if (!raw) return null;

  const segments = raw.split("/");
  if (segments.every(segment => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(segment))) {
    const tenantAvatar = (segments.length === 4 || segments.length === 5) && segments[0] === "tenants" &&
      segments[1] === tenantId && segments[2] === "avatars";
    const platformAvatar = (segments.length === 3 || segments.length === 4) && segments[0] === "platform" && segments[1] === "avatars";
    if (tenantAvatar || platformAvatar) {
      const origin = process.env.NODE_ENV === "production" ? "http://minio:9000" : "http://localhost:4000";
      return new URL("/riwaq-storage-bucket/" + raw, origin);
    }
  }

  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && !url.port && !url.username && !url.password &&
        /^(lh3|lh4|lh5|lh6)\.googleusercontent\.com$/.test(url.hostname)) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

export async function readAcademyAvatar(response: Response): Promise<Uint8Array<ArrayBuffer> | null> {
  const declared = Number(response.headers.get("content-length"));
  if (!response.ok || !response.body || declared > MAX_ACADEMY_AVATAR_BYTES) return null;

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ACADEMY_AVATAR_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) return null;
  const image = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    image.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return image;
}
