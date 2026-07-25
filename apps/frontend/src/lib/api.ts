import axios from 'axios';

const api = axios.create({
  // Automatically fallback to port 4000 if NEXT_PUBLIC_API_URL isn't set
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach JWT token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; riwaq_token=`);
    const token = parts.length === 2 ? parts.pop()?.split(';').shift() : null;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Auto-detect the subdomain from window.location and append to headers
    const hostname = window.location.hostname;
    if (hostname !== 'localhost' && hostname !== 'riwaq.com') {
      const subdomain = hostname.split('.')[0];
      config.headers['x-tenant-subdomain'] = subdomain;
    }
  }
  return config;
});

export default api;
