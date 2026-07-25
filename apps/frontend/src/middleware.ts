import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};

export function middleware(req: NextRequest) {
  const url = req.nextUrl;
  
  // Extract hostname (e.g. ahmed.riwaq.com or riwaq.com)
  const hostname = req.headers.get('host') || 'riwaq.com';

  // Support local development
  const isLocal = hostname.includes('localhost');
  const rootDomain = isLocal ? 'localhost:3000' : 'riwaq.com';
  
  // Check if it's a subdomain and not www
  const isSubdomain = hostname !== rootDomain && hostname !== `www.${rootDomain}`;
  
  if (isSubdomain) {
    const subdomain = hostname.replace(`.${rootDomain}`, '');
    // Rewrite requests to the dynamic tenant route segment `/[tenant]/path`
    return NextResponse.rewrite(new URL(`/${subdomain}${url.pathname}`, req.url));
  }

  // Requests to the root domain fall through to `/` naturally
  return NextResponse.next();
}
