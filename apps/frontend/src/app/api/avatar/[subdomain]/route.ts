import { NextRequest, NextResponse } from "next/server";
import { serverApiGet } from "@/lib/serverApi";
import { resolveStorageUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ subdomain: string }> }
) {
  const { subdomain } = await context.params;

  try {
    const data = await serverApiGet<{
      tenant: {
        name: string;
        teacher?: { avatarUrl: string | null } | null;
      };
    }>(`/public/tenants/${subdomain}`);

    const rawAvatar = data?.tenant?.teacher?.avatarUrl;
    const avatarUrl = resolveStorageUrl(rawAvatar);

    if (avatarUrl) {
      // In Docker on VPS, minio internal endpoint is http://minio:9000/riwaq-storage-bucket/
      const internalCandidate = avatarUrl.replace(
        /^https:\/\/api\.riwaq-academy\.org\/riwaq-storage-bucket\//,
        "http://minio:9000/riwaq-storage-bucket/"
      );

      let imageRes: Response | null = null;
      try {
        imageRes = await fetch(internalCandidate, {
          headers: { "User-Agent": "Mozilla/5.0 Riwaq-Avatar-Proxy" },
          cache: "no-store",
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        imageRes = null;
      }

      if (!imageRes || !imageRes.ok) {
        try {
          imageRes = await fetch(avatarUrl, {
            headers: { "User-Agent": "Mozilla/5.0 Riwaq-Avatar-Proxy" },
            cache: "no-store",
            signal: AbortSignal.timeout(4000),
          });
        } catch {
          imageRes = null;
        }
      }

      if (imageRes && imageRes.ok) {
        const contentType = imageRes.headers.get("content-type") || "image/jpeg";
        const buffer = await imageRes.arrayBuffer();

        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Content-Length": String(buffer.byteLength),
            "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
    }
  } catch (e) {
    console.error("Avatar proxy error for subdomain:", subdomain, e);
  }

  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0];
  return NextResponse.redirect(`https://${rootDomain}/og-image.png`, 302);
}
