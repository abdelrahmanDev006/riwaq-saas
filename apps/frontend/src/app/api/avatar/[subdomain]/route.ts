import { NextRequest, NextResponse } from "next/server";
import { serverApiGet } from "@/lib/serverApi";
import { ACADEMY_AVATAR_TYPES, getAcademyAvatarSource, readAcademyAvatar } from "@/lib/academyAvatar";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ subdomain: string }> }
) {
  const { subdomain } = await context.params;
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0];
  const fallback = () => NextResponse.redirect(`https://${rootDomain}/og-image.png`, 302);

  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(subdomain)) return fallback();

  try {
    const data = await serverApiGet<{
      tenant: { id: string; teacher?: { avatarUrl: string | null } | null };
    }>(`/public/tenants/${subdomain}`);
    const source = data && getAcademyAvatarSource(data.tenant.teacher?.avatarUrl, data.tenant.id);
    if (!source) return fallback();

    const response = await fetch(source, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
    if (!ACADEMY_AVATAR_TYPES.has(contentType)) return fallback();
    const image = await readAcademyAvatar(response);
    if (!image) return fallback();

    return new NextResponse(image, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(image.byteLength),
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return fallback();
  }
}
