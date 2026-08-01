import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const api = axios.create({
  // Automatically fallback to port 4000 if NEXT_PUBLIC_API_URL isn't set
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const isIpLikeHost = (hostname: string) => /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);

// --- Cross-Subdomain Token Handoff ---
if (typeof window !== 'undefined') {
  const urlParams = new URLSearchParams(window.location.search);
  const urlToken = urlParams.get('handoffToken');
  const urlRefreshToken = urlParams.get('handoffRefresh');
  const urlRole = urlParams.get('handoffRole');
  const urlName = urlParams.get('handoffName');
  if (urlToken) {
    localStorage.setItem('riwaq_token', urlToken);
    if (urlRefreshToken) {
      localStorage.setItem('riwaq_refresh_token', urlRefreshToken);
    }
    if (urlRole) localStorage.setItem('riwaq_role', urlRole);
    if (urlName) localStorage.setItem('riwaq_name', decodeURIComponent(urlName));
    // Clean the URL without reloading
    const newUrl = window.location.pathname;
    window.history.replaceState({}, document.title, newUrl);
  }
}

// Interceptor to attach tenant subdomain context
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const isAdminPath = config.url?.includes('/admin');
    const token = isAdminPath
      ? localStorage.getItem('riwaq_admin_token') || localStorage.getItem('riwaq_token')
      : localStorage.getItem('riwaq_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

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

// --- Silent token refresh interceptor ---
let isRefreshing = false;
let failedQueue: { resolve: (value?: unknown) => void; reject: (reason?: unknown) => void }[] = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token ?? undefined);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (!originalRequest) {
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
      const rToken = url.startsWith('/admin') 
        ? localStorage.getItem('riwaq_admin_refresh_token') 
        : localStorage.getItem('riwaq_refresh_token');

      // If there is no refresh token, don't even try to refresh.
      if (!rToken) {
        isRefreshing = false;
        return Promise.reject(error);
      }

      try {
        const refreshRes = await api.post(refreshUrl, { refreshToken: rToken }, { _retry: true } as unknown as InternalAxiosRequestConfig);
        const newToken = refreshRes.data?.token;
        const newRefreshToken = refreshRes.data?.refreshToken;
        if (newToken && typeof window !== 'undefined') {
          if (url.startsWith('/admin')) {
            localStorage.setItem('riwaq_admin_token', newToken);
            if (newRefreshToken) localStorage.setItem('riwaq_admin_refresh_token', newRefreshToken);
          } else {
            localStorage.setItem('riwaq_token', newToken);
            if (newRefreshToken) localStorage.setItem('riwaq_refresh_token', newRefreshToken);
          }
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
          }
        }
        processQueue(null, newToken);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError instanceof Error ? refreshError : new Error(String(refreshError)), null);
        
        // If refresh fails, it means the session is truly dead.
        // Clean up tokens to prevent infinite loops.
        if (typeof window !== 'undefined') {
          if (url.startsWith('/admin')) {
            localStorage.removeItem('riwaq_admin_token');
            localStorage.removeItem('riwaq_admin_refresh_token');
            window.location.href = '/admin/login';
          } else {
            localStorage.removeItem('riwaq_token');
            localStorage.removeItem('riwaq_refresh_token');
            localStorage.removeItem('riwaq_role');
            localStorage.removeItem('riwaq_name');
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
