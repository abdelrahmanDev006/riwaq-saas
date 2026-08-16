import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const api = axios.create({
  // Automatically fallback to port 4000 if NEXT_PUBLIC_API_URL isn't set
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    // Bypass browser HTTP cache so late GET responses always return full
    // bodies instead of 304-with-empty-body (which silently discards fields
    // like avatarUrl).
    'Cache-Control': 'no-store',
    Pragma: 'no-cache',
  },
});

const isIpLikeHost = (hostname: string) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);

// Access tokens live in httpOnly cookies set by the backend; JS can never read
// them, which neutralizes XSS token theft. Only non-sensitive UI state (role,
// name) is mirrored to localStorage for rendering.
export const isAuthenticated = (): boolean => {
  if (typeof window === "undefined") return false;
  return !!(localStorage.getItem("riwaq_role") || localStorage.getItem("riwaq_user"));
};

export const clearLocalSession = (admin = false): void => {
  localStorage.removeItem("riwaq_role");
  localStorage.removeItem("riwaq_name");
  localStorage.removeItem("riwaq_user");
  localStorage.removeItem("riwaq_token");
  if (admin) {
    localStorage.removeItem("riwaq_admin_role");
    localStorage.removeItem("riwaq_admin_token");
  }
};

// --- Cross-Subdomain Token Handoff (secure code exchange) ---
if (typeof window !== 'undefined') {
  const urlParams = new URLSearchParams(window.location.search);
  const handoffCode = urlParams.get('handoffCode');
  if (handoffCode) {
    // Clean the URL immediately to prevent code leakage
    const newUrl = window.location.pathname;
    window.history.replaceState({}, document.title, newUrl);
    // Redeem the code for real tokens via API — tokens are set as httpOnly cookies
    api.post('/auth/handoff', { code: handoffCode })
      .then((res) => {
        if (res.data?.token) localStorage.setItem('riwaq_token', res.data.token);
        if (res.data?.role) localStorage.setItem('riwaq_role', res.data.role);
        if (res.data?.firstName) localStorage.setItem('riwaq_name', res.data.firstName);
        // Reload to apply the new session
        window.location.reload();
      })
      .catch(() => {
        // Code was invalid or expired — redirect to login
        clearLocalSession();
        window.location.href = '/login';
      });
  }
}

// Interceptor to attach tenant subdomain context and Authorization header fallback
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const isAdminPath = config.url?.includes('/admin');
    const token = isAdminPath
      ? localStorage.getItem('riwaq_admin_token')
      : localStorage.getItem('riwaq_token');

    if (token && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    // Auto-detect subdomain (skip for admin routes)
    if (!isAdminPath) {
      const hostname = window.location.hostname;
      let subdomain = '';
      const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'riwaq.com').split(':')[0];

      // Localhost subdomains: academy.localhost
      if (hostname.endsWith('.localhost')) {
        subdomain = hostname.slice(0, hostname.indexOf('.localhost'));
      }
      // Production subdomains: academy.riwaq.com (hostname must end with .rootDomain)
      else if (rootDomain !== 'localhost' && hostname.endsWith(`.${rootDomain}`) && hostname !== `www.${rootDomain}`) {
        subdomain = hostname.slice(0, hostname.indexOf(`.${rootDomain}`));
      }
      // All other hostnames (Railway, Vercel, raw IPs, etc.) are treated as the
      // root domain — no tenant subdomain header is attached.

      if (subdomain && subdomain !== 'www' && subdomain !== 'admin' && !subdomain.match(/^\d+$/)) {
        config.headers['x-tenant-subdomain'] = subdomain;
      }
    }
  }
  return config;
});

// --- Silent token refresh interceptor (cookies-only) ---
let isRefreshing = false;
let failedQueue: { resolve: (value?: unknown) => void; reject: (reason?: unknown) => void }[] = [];

const processQueue = (error: Error | null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(undefined);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Express 5 axios type quirk: interceptor config may be undefined on canceled requests
    if (!originalRequest?.url) {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    const url = originalRequest.url ?? '';

    // Only attempt refresh once per request on 401 and avoid refreshing the refresh endpoint itself
    if (status === 401 && !originalRequest._retry && !url.includes('/refresh') && !url.includes('/login')) {
      if (isRefreshing) {
        try {
          await new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          });
          return api(originalRequest);
        } catch (err) {
          return Promise.reject(err);
        }
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshUrl = url.startsWith('/admin') ? '/admin/refresh' : '/auth/refresh';

      try {
        // The refresh token is sent automatically via httpOnly cookie; the new
        // access token is set as an httpOnly cookie by the backend response.
        await api.post(refreshUrl, {}, { _retry: true } as unknown as InternalAxiosRequestConfig);
        processQueue(null);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError instanceof Error ? refreshError : new Error(String(refreshError)));

        // If refresh fails, it means the session is truly dead.
        // Clean up non-sensitive UI state to prevent loops.
        if (typeof window !== 'undefined') {
          if (url.startsWith('/admin')) {
            clearLocalSession(true);
            window.location.href = '/admin';
          } else {
            clearLocalSession();
            if (!url.includes('/me')) {
              // Only force redirect if they are not already checking auth status
              window.location.href = '/login';
            }
          }
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;