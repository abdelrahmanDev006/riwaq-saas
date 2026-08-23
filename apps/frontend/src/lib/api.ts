import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

export const getApiBaseUrl = (): string => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    if (hostname !== "localhost" && hostname !== "127.0.0.1" && !hostname.endsWith(".localhost")) {
      const parts = hostname.split(".");
      const rootDomain = parts.length > 2 ? parts.slice(-2).join(".") : hostname;
      return `https://api.${rootDomain}/api/v1`;
    }
  }
  return process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";
};

const api = axios.create({
  // Automatically fallback to port 4000 if NEXT_PUBLIC_API_URL isn't set
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    // Bypass browser HTTP cache so late GET responses always return full
    // bodies instead of 304-with-empty-body (which silently discards fields
    // like avatarUrl).
    "Cache-Control": "no-store",
    Pragma: "no-cache",
  },
});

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
  localStorage.removeItem("riwaq_subdomain");
  localStorage.removeItem("riwaq_token");
  if (admin) {
    localStorage.removeItem("riwaq_admin_role");
    localStorage.removeItem("riwaq_admin_token");
  }
  if (typeof document !== "undefined") {
    document.cookie = "riwaq_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
    document.cookie = "riwaq_refresh=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
    const host = window.location.hostname;
    const parts = host.split(".");
    if (parts.length >= 2) {
      const root = parts.slice(-2).join(".");
      document.cookie = `riwaq_token=; path=/; domain=.${root}; expires=Thu, 01 Jan 1970 00:00:01 GMT;`;
      document.cookie = `riwaq_refresh=; path=/; domain=.${root}; expires=Thu, 01 Jan 1970 00:00:01 GMT;`;
    }
  }
};

// --- Cross-Subdomain Token Handoff (secure code exchange) ---
let handoffPromise: Promise<any> | null = null;

if (typeof window !== 'undefined') {
  const urlParams = new URLSearchParams(window.location.search);
  const handoffCode = urlParams.get('handoffCode');
  if (handoffCode) {
    // Clean the URL immediately to prevent code leakage
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, document.title, cleanUrl);

    // Redeem the code for real tokens via API — tokens are set as httpOnly cookies
    handoffPromise = api.post('/auth/handoff', { code: handoffCode })
      .then((res) => {
        if (res.data?.role) localStorage.setItem('riwaq_role', res.data.role);
        if (res.data?.firstName) localStorage.setItem('riwaq_name', res.data.firstName);
        if (res.data?.subdomain) localStorage.setItem('riwaq_subdomain', res.data.subdomain);

        const currentPath = window.location.pathname;
        if (currentPath.endsWith('/login') || currentPath.endsWith('/register')) {
          const role = res.data?.role;
          const sub = res.data?.subdomain;
          const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'riwaq-academy.org').split(':')[0];
          const isLocal = rootDomain.includes('localhost');
          const protocol = window.location.protocol;
          const port = window.location.port ? `:${window.location.port}` : '';
          const hostname = window.location.hostname;
          const isTenant = hostname.includes('.') && !hostname.startsWith('www.') && !hostname.startsWith('api.') && hostname !== rootDomain;

          if (role === 'TENANT_ADMIN' || role === 'INSTRUCTOR') {
            if (isTenant) {
              window.location.href = '/dashboard';
            } else if (sub) {
              window.location.href = `${protocol}//${sub}.${isLocal ? 'localhost' : rootDomain}${port}/dashboard`;
            } else {
              window.location.href = '/dashboard';
            }
          } else if (role === 'STUDENT') {
            window.location.href = '/';
          }
        }

        return res.data;
      })
      .catch((err) => {
        console.error("Handoff exchange failed:", err);
        clearLocalSession();
        return null;
      });
  }
}

// SEC-04: Multi-tier CSRF Token management (Cookie -> In-Memory -> SessionStorage)
let inMemoryCsrfToken: string | null = null;

export const setCsrfToken = (token: string): void => {
  if (!token) return;
  inMemoryCsrfToken = token;
  if (typeof sessionStorage !== "undefined") {
    try {
      sessionStorage.setItem("riwaq_csrf_token", token);
    } catch (e) {
      void e;
    }
  }
};

export const getCsrfToken = (): string | null => {
  if (typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)riwaq_csrf=([^;]*)/);
    if (match && match[1]) return decodeURIComponent(match[1]);
  }
  if (inMemoryCsrfToken) return inMemoryCsrfToken;
  if (typeof sessionStorage !== "undefined") {
    try {
      const stored = sessionStorage.getItem("riwaq_csrf_token");
      if (stored) return stored;
    } catch (e) {
      void e;
    }
  }
  return null;
};

// Interceptor to attach tenant subdomain context and Authorization header fallback
api.interceptors.request.use(async (config) => {
  if (typeof window !== 'undefined') {
    // If a handoff code is actively being redeemed, wait for completion before making any auth requests!
    if (handoffPromise && !config.url?.includes('/auth/handoff')) {
      try {
        await handoffPromise;
      } catch (e) {
        void e;
      }
    }

    const dynamicBase = getApiBaseUrl();
    if (config.baseURL && (config.baseURL.includes('localhost:4000') || !config.baseURL)) {
      config.baseURL = dynamicBase;
    }

    const isAdminPath = config.url?.includes('/admin') || (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin'));
    const token = isAdminPath
      ? (localStorage.getItem('riwaq_admin_token') || localStorage.getItem('riwaq_token'))
      : (localStorage.getItem('riwaq_token') || localStorage.getItem('riwaq_admin_token'));

    if (isAdminPath) {
      config.headers['x-admin-context'] = 'true';
    }

    if (token && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    // SEC-04: Attach CSRF token for state-changing requests
    const method = (config.method || 'get').toUpperCase();
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(method) && !config.url?.includes('/auth/csrf')) {
      let csrfToken = getCsrfToken();
      if (!csrfToken && typeof window !== 'undefined') {
        try {
          const csrfRes = await axios.get(`${dynamicBase}/auth/csrf`, { withCredentials: true });
          if (csrfRes.data?.csrfToken) {
            setCsrfToken(csrfRes.data.csrfToken);
            csrfToken = csrfRes.data.csrfToken;
          }
        } catch (e) {
          void e;
        }
      }
      if (csrfToken) {
        config.headers['x-csrf-token'] = csrfToken;
      }
    }

    // Auto-detect subdomain (skip for admin routes)
    if (!isAdminPath) {
      const hostname = window.location.hostname;
      let subdomain = '';
      const isLocal = hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost");

      if (isLocal && hostname.endsWith(".localhost")) {
        subdomain = hostname.slice(0, hostname.indexOf(".localhost"));
      } else if (!isLocal) {
        const parts = hostname.split(".");
        if (parts.length >= 3) {
          const candidate = parts[0];
          if (candidate !== "www" && candidate !== "api" && candidate !== "admin") {
            subdomain = candidate;
          }
        }
      }

      if (subdomain && !subdomain.match(/^\d+$/)) {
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
  (response) => {
    // Capture CSRF token from response headers if provided
    const csrfHeader = response.headers['x-csrf-token'];
    if (csrfHeader && typeof csrfHeader === 'string') {
      setCsrfToken(csrfHeader);
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Express 5 axios type quirk: interceptor config may be undefined on canceled requests
    if (!originalRequest?.url) {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    const url = originalRequest.url ?? '';

    // Only attempt refresh once per request on 401 and avoid refreshing the refresh, login, or logout endpoints
    if (status === 401 && !originalRequest._retry && !url.includes('/refresh') && !url.includes('/login') && !url.includes('/logout')) {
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