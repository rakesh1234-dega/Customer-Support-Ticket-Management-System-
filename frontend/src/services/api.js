import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'stms_auth_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof unauthorizedHandler === 'function') {
      const requestUrl = error.config?.url || '';
      if (!requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
        unauthorizedHandler();
      }
    }

    const isBackendUnreachable =
      error.code === 'ERR_NETWORK' ||
      error.code === 'ECONNABORTED' ||
      (!error.response?.data?.message && [500, 502, 503, 504].includes(error.response?.status));

    const message =
      error.response?.data?.message ||
      (isBackendUnreachable
        ? 'Cannot reach the backend API server. Please verify the backend server is running and connected to MongoDB.'
        : 'An unexpected error occurred.');

    const normalizedError = new Error(message);
    normalizedError.status = error.response?.status;
    normalizedError.details = error.response?.data?.errors || null;
    return Promise.reject(normalizedError);
  }
);

export default api;
