import axios from 'axios';

const DEFAULT_CLOUD_ORIGIN = 'https://erp-w22t.onrender.com';

export function resolveBackendOrigin() {
  const envUrl = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  try {
    const saved = String(localStorage.getItem('lalani_api_base') || '').trim().replace(/\/+$/, '');
    if (saved) return saved;
  } catch { /* ignore */ }
  if (typeof window !== 'undefined' && /\.vercel\.app$/i.test(window.location.hostname)) {
    return DEFAULT_CLOUD_ORIGIN;
  }
  return '';
}

const origin = resolveBackendOrigin();
const BASE_URL = origin ? `${origin}/inv-api` : '/inv-api';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lc_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.endsWith('/login')) {
      localStorage.removeItem('lc_token');
      localStorage.removeItem('lc_user');
      window.location.href = '/inventory-ui/login';
    }
    return Promise.reject(err);
  }
);

export default api;
