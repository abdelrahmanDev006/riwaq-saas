import { createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request } from 'express';

// Canonical bytes: METHOD + LF + exact /api/v1 path/query + LF + IP + LF + Unix seconds.
// Query order is retained; rewriting any byte invalidates the signature.
export function isPublicSSRPath(path: string): boolean {
  const pathname = path.split('?')[0];
  return /^\/api\/v1\/public\/(?:top-teachers|sitemap-data|tenants\/[A-Za-z0-9_-]+(?:\/courses\/[A-Za-z0-9_-]+(?:\/reviews)?)?)$/.test(pathname)
    && !/[\r\n#]/.test(path);
}
export function verifiedSSRVisitorIP(req: Request): string | null {
  const secret = process.env.SSR_PROXY_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32 || req.method !== 'GET' || !isPublicSSRPath(req.originalUrl)) return null;
  const ip = req.headers['x-riwaq-ssr-ip'];
  const timestamp = req.headers['x-riwaq-ssr-timestamp'];
  const signature = req.headers['x-riwaq-ssr-signature'];
  if (typeof ip !== 'string' || !isIP(ip) || ip.trim() !== ip || typeof timestamp !== 'string' || !/^\d{10}$/.test(timestamp)
      || typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)) return null;
  const age = Math.floor(Date.now()/1000) - Number(timestamp);
  if (age < 0 || age > 30) return null;
  const expected = createHmac('sha256', secret).update(`GET\n${req.originalUrl}\n${ip}\n${timestamp}`).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex')) ? ip : null;
}
