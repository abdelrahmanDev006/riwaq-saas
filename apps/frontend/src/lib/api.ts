import axios from 'axios';

const api = axios.create({
  // Automatically fallback to port 4000 if NEXT_PUBLIC_API_URL isn't set
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const isIpLikeHost = (hostname: string) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);

// Interceptor to attach tenant subdomain context
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const isAdminPath = config.url?.includes('/admin');

    // Auto-detect subdomain (skip for admin routes)
    if (!isAdminPath) {
      const hostname = window.location.hostname;
      let subdomain = '';
      const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'riwaq.com';

      if (
        hostname !== 'localhost' &&
        hostname !== rootDomain &&
        hostname !== `www.${rootDomain}` &&
        !isIpLikeHost(hostname)
      ) {
        subdomain = hostname.split('.')[0];
      }

      if (subdomain && subdomain !== 'localhost' && subdomain !== 'www' && subdomain !== 'admin' && !subdomain.match(/^\d+$/)) {
        config.headers['x-tenant-subdomain'] = subdomain;
      }
    }
  }
  return config;
});

export default api;
