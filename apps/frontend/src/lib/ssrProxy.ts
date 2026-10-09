import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';

// Must match backend ssrProxy: exact METHOD, path/query, single IP, Unix seconds, LF separators.
export function createSSRHeaders(method: string, path: string, visitorIP: string | null, timestamp: number, secret: string | undefined): Record<string,string> {
  if (method !== 'GET' || !/^\/api\/v1\/public\/(?:top-teachers|sitemap-data|tenants\/[A-Za-z0-9_-]+(?:\/courses\/[A-Za-z0-9_-]+(?:\/reviews)?)?)(?:\?[^\r\n#]*)?$/.test(path)
    || !visitorIP || !isIP(visitorIP) || visitorIP.trim() !== visitorIP || !secret || Buffer.byteLength(secret)<32 || !Number.isSafeInteger(timestamp)) return {};
  return {
    'x-riwaq-ssr-ip': visitorIP,
    'x-riwaq-ssr-timestamp': String(timestamp),
    'x-riwaq-ssr-signature': createHmac('sha256',secret).update(`${method}\n${path}\n${visitorIP}\n${timestamp}`).digest('hex'),
  };
}
