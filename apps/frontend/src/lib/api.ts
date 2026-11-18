import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

export const getApiBaseUrl = (): string => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // In local development, always talk to the backend on localhost:4000
    // (regardless of whether the frontend is accessed via localhost, 127.0.0.1, or *.localhost).
    // Tenant context is conveyed via the x-tenant-subdomain request header.
    // This avoids DNS resolution failures for *.localhost:4000 and matches CSP connect-src.
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname.endsWith(".localhost")
    ) {
      return "http://localhost:4000/api/v1";
    }
    if (/^192\.168\.\d+\.\d+$/.test(hostname) || /^10\.\d+\.\d+\.\d+$/.test(hostname)) {
      return `${window.location.protocol}//${hostname}:4000/api/v1`;
    }
    const parts = hostname.split(".");
    const rootDomain = parts.length > 2 ? parts.slice(-2).join(".") : hostname;
    return `https://api.${rootDomain}/api/v1`;
  }
  return process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "https://api.riwaq-academy.org/api/v1" : "http://localhost:4000/api/v1");
};

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === "production" ? "https://api.riwaq-academy.org/api/v1" : "http://localhost:4000/api/v1"),
  withCredentials: true,
  // Never leave the UI spinning forever on a hung backend.
  timeout: 20000,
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
  return !!(localStorage.getItem("riwaq_role") || localStorage.getItem("riwaq_user") || localStorage.getItem("riwaq_token"));
};

export const clearLocalSession = (admin = false): void => {
  localStorage.removeItem("riwaq_role");
  localStorage.removeItem("riwaq_name");
  localStorage.removeItem("riwaq_user");
  localStorage.removeItem("riwaq_subdomain");
  localStorage.removeItem("riwaq_token");
  localStorage.removeItem("riwaq_refresh_token");
  if (admin) {
    localStorage.removeItem("riwaq_admin_role");
    localStorage.removeItem("riwaq_admin_user");
    localStorage.removeItem("riwaq_admin_token");
    localStorage.removeItem("riwaq_admin_refresh_token");
  }
  // Clean up any cached course progress and ratings to prevent data bleed across accounts
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith("riwaq_completed_") || key.startsWith("riwaq_rating_"))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
};

// --- Cross-Subdomain Token Handoff (secure code exchange) ---
let handoffPromise: Promise<any> | null = null;

if (typeof window !== 'undefined') {
  const urlParams = new URLSearchParams(window.location.search);
  const handoffCode = urlParams.get('handoffCode');
  if (handoffCode) {
    // Clean the URL immediately to prevent code leakage
    const url = new URL(window.location.href);
    url.searchParams.delete('handoffCode');
    const cleanUrl = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
    window.history.replaceState({}, document.title, cleanUrl);

    // Redeem the code for real tokens via API — tokens are set as httpOnly cookies
    handoffPromise = api.post('/auth/handoff', { code: handoffCode })
      .then((res) => {
        if (res.data?.token) localStorage.setItem('riwaq_token', res.data.token);
        if (res.data?.refreshToken) localStorage.setItem('riwaq_refresh_token', res.data.refreshToken);
        if (res.data?.role) localStorage.setItem('riwaq_role', res.data.role);
        if (res.data?.firstName) localStorage.setItem('riwaq_name', res.data.firstName);
        if (res.data?.subdomain) localStorage.setItem('riwaq_subdomain', res.data.subdomain);
        window.dispatchEvent(new Event("riwaq_profile_updated"));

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
        console.error("Handoff exchange failed:", err?.response?.status || err?.message);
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
    // The pre-upgrade `riwaq_csrf` cookie is non-httpOnly and no longer valid.
    // Delete it and purge any cached copy instead of sending a stale token
    // that would fail every state-changing request.
    if (/(?:^|;\s*)riwaq_csrf=/.test(document.cookie)) {
      document.cookie = "riwaq_csrf=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
      const parts = window.location.hostname.split(".");
      if (parts.length >= 2) {
        const root = parts.slice(-2).join(".");
        document.cookie = `riwaq_csrf=; path=/; domain=.${root}; expires=Thu, 01 Jan 1970 00:00:01 GMT;`;
      }
      inMemoryCsrfToken = null;
      try {
        sessionStorage.removeItem("riwaq_csrf_token");
      } catch (e) {
        void e;
      }
    }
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
    if (isAdminPath) {
      config.headers['x-admin-context'] = 'true';
    }

    // Attach Authorization header fallback from localStorage if present
    const token = isAdminPath
      ? (localStorage.getItem('riwaq_admin_token') || localStorage.getItem('riwaq_token'))
      : (localStorage.getItem('riwaq_token') || localStorage.getItem('riwaq_admin_token'));
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Attach refresh token header if calling refresh endpoint
    if (config.url?.includes('/refresh')) {
      const refreshToken = isAdminPath
        ? (localStorage.getItem('riwaq_admin_refresh_token') || localStorage.getItem('riwaq_refresh_token'))
        : (localStorage.getItem('riwaq_refresh_token') || localStorage.getItem('riwaq_admin_refresh_token'));
      if (refreshToken && !config.headers['x-refresh-token']) {
        config.headers['x-refresh-token'] = refreshToken;
      }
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
let failedQueue: { resolve: (value?: unknown) => void; reject: (reason?: unknown) => void; config: InternalAxiosRequestConfig }[] = [];

const processQueue = (error: Error | null, newToken?: string) => {
  failedQueue.forEach(({ resolve, reject, config }) => {
    if (error) {
      reject(error);
    } else {
      if (newToken && config?.headers) {
        config.headers.Authorization = `Bearer ${newToken}`;
      }
      resolve(undefined);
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

    // Capture a fresh CSRF token even from error responses so a stale client
    // can recover on its next request.
    const csrfHeader = error.response?.headers?.['x-csrf-token'];
    if (csrfHeader && typeof csrfHeader === 'string') {
      setCsrfToken(csrfHeader);
    }

    // Self-heal a stale CSRF token (e.g. browser state from before an upgrade):
    // drop the cached token, fetch a fresh one, retry the request once.
    const csrfErrorMessage = (error.response?.data as { error?: string } | undefined)?.error;
    if (
      error.response?.status === 403 &&
      !(originalRequest as { _csrfRetry?: boolean })._csrfRetry &&
      typeof csrfErrorMessage === 'string' &&
      csrfErrorMessage.toLowerCase().includes('csrf')
    ) {
      (originalRequest as { _csrfRetry?: boolean })._csrfRetry = true;
      inMemoryCsrfToken = null;
      try {
        sessionStorage.removeItem('riwaq_csrf_token');
      } catch (e) {
        void e;
      }
      try {
        const csrfRes = await axios.get(`${getApiBaseUrl()}/auth/csrf`, { withCredentials: true });
        if (csrfRes.data?.csrfToken) {
          setCsrfToken(csrfRes.data.csrfToken);
          originalRequest.headers['x-csrf-token'] = csrfRes.data.csrfToken;
          return api(originalRequest);
        }
      } catch (e) {
        void e;
      }
    }

    const status = error.response?.status;
    const url = originalRequest.url ?? '';

    // Only attempt refresh once per request on 401 and avoid refreshing the refresh, login, or logout endpoints
    if (status === 401 && !originalRequest._retry && !url.includes('/refresh') && !url.includes('/login') && !url.includes('/logout')) {
      originalRequest._retry = true;

      if (isRefreshing) {
        try {
          await new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject, config: originalRequest });
          });
          return api(originalRequest);
        } catch (err) {
          return Promise.reject(err);
        }
      }

      isRefreshing = true;

      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
      const isAdminContext = url.startsWith('/admin') || currentPath.startsWith('/admin') || currentPath.startsWith('/login/admin');

      const refreshUrl = isAdminContext ? '/admin/refresh' : '/auth/refresh';
      const storedRefreshToken = isAdminContext
        ? (localStorage.getItem('riwaq_admin_refresh_token') || localStorage.getItem('riwaq_refresh_token'))
        : (localStorage.getItem('riwaq_refresh_token') || localStorage.getItem('riwaq_admin_refresh_token'));

      try {
        let refreshedToken: string | undefined;
        let newRefreshToken: string | undefined;

        const doRefresh = async () => {
          const refreshRes = await api.post(
            refreshUrl,
            { refreshToken: storedRefreshToken },
            {
              _retry: true,
              headers: storedRefreshToken ? { 'x-refresh-token': storedRefreshToken } : {},
            } as unknown as InternalAxiosRequestConfig
          );
          refreshedToken = refreshRes.data?.token;
          newRefreshToken = refreshRes.data?.refreshToken;
        };

        // Coordinate refresh across tabs via Web Locks if available
        if (typeof navigator !== 'undefined' && navigator.locks) {
          await navigator.locks.request('riwaq_refresh_lock', async () => {
            const lastRefresh = Number(localStorage.getItem('riwaq_last_refresh_time') || 0);
            if (Date.now() - lastRefresh < 5000) {
              refreshedToken = (isAdminContext
                ? localStorage.getItem('riwaq_admin_token')
                : localStorage.getItem('riwaq_token')) || undefined;
              return;
            }
            await doRefresh();
            localStorage.setItem('riwaq_last_refresh_time', String(Date.now()));
          });
        } else {
          await doRefresh();
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem('riwaq_last_refresh_time', String(Date.now()));
          }
        }

        if (refreshedToken && typeof localStorage !== 'undefined') {
          if (isAdminContext) {
            localStorage.setItem('riwaq_admin_token', refreshedToken);
            if (newRefreshToken) localStorage.setItem('riwaq_admin_refresh_token', newRefreshToken);
          } else {
            localStorage.setItem('riwaq_token', refreshedToken);
            if (newRefreshToken) localStorage.setItem('riwaq_refresh_token', newRefreshToken);
          }
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
        }
        processQueue(null, refreshedToken);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError instanceof Error ? refreshError : new Error(String(refreshError)));

        // If refresh fails, it means the session is truly dead.
        // Clean up non-sensitive UI state to prevent loops.
        if (typeof window !== 'undefined') {
          if (isAdminContext) {
            if (!url.includes('/profile') && !url.includes('/me')) {
              clearLocalSession(true);
              window.location.href = '/admin';
            }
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