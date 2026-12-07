import axios from 'axios';
import { isDevToken } from './tokens';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
});

/**
 * Normalizes backend validation and HTTP error responses into { message, fieldErrors, status }.
 * @param {unknown} err
 * @returns {{ message: string, fieldErrors: Record<string, string>, status: number|null }}
 */
export function normalizeApiError(err) {
  if (err && typeof err === 'object' && typeof err.message === 'string' && err.fieldErrors && !err.response) {
    return {
      message: err.message,
      fieldErrors: err.fieldErrors,
      status: err.status ?? null,
    };
  }

  const status = err?.response?.status ?? null;
  const payload = err?.response?.data;
  const errorObj = payload?.error && typeof payload.error === 'object' ? payload.error : null;

  const message =
    errorObj?.message ||
    payload?.message ||
    (typeof payload?.error === 'string' ? payload.error : null) ||
    err?.message ||
    'Something went wrong. Please try again.';

  const fieldErrors = {};
  const rawDetails = errorObj?.details ?? errorObj?.errors ?? payload?.details ?? payload?.errors ?? payload?.fieldErrors;

  if (Array.isArray(rawDetails)) {
    for (const item of rawDetails) {
      if (!item || typeof item !== 'object') continue;
      const rawField = Array.isArray(item.path)
        ? item.path.join('.')
        : item.field || item.path || item.param || item.key;
      const msg = item.message || item.msg;
      if (rawField && msg && !fieldErrors[rawField]) {
        fieldErrors[rawField] = String(msg);
      }
    }
  } else if (rawDetails && typeof rawDetails === 'object') {
    for (const [key, val] of Object.entries(rawDetails)) {
      if (Array.isArray(val) && val.length > 0) {
        fieldErrors[key] = String(val[0]);
      } else if (typeof val === 'string' && val) {
        fieldErrors[key] = val;
      } else if (val && typeof val === 'object' && val.message) {
        fieldErrors[key] = String(val.message);
      }
    }
  }

  return { message, fieldErrors, status };
}

/**
 * Extracts normalized pagination metadata from an Axios response or payload, if present.
 * @param {unknown} resOrPayload
 * @returns {Record<string, unknown>|null}
 */
export function extractPaginationMeta(resOrPayload) {
  const payload = resOrPayload?.data && 'success' in resOrPayload.data
    ? resOrPayload.data
    : resOrPayload;
  const meta = payload?.data?.pagination ?? payload?.pagination ?? payload?.meta ?? null;
  if (!meta || typeof meta !== 'object') return null;

  const page = meta.page ?? meta.currentPage ?? 1;
  const limit = meta.limit ?? meta.perPage ?? meta.pageSize ?? null;
  const total = meta.total ?? meta.totalCount ?? meta.totalItems ?? meta.count ?? null;
  const totalPages =
    meta.totalPages ??
    meta.pages ??
    (total !== null && limit ? Math.max(1, Math.ceil(total / limit)) : null);

  return {
    ...meta,
    page,
    limit,
    total,
    totalPages,
  };
}

/**
 * Standard response unwrapper for *.api.js modules.
 * Unwraps `{ success, data }` into `data`, and preserves `{ data, meta }` when pagination meta is present.
 * @param {unknown} res
 * @returns {any}
 */
export function unwrapResponse(res) {
  const payload = res?.data !== undefined ? res.data : res;
  if (!payload || typeof payload !== 'object') return payload;

  const meta = extractPaginationMeta(payload);
  const data = 'data' in payload ? payload.data : payload;

  return meta ? { data, meta } : data;
}

/**
 * Awaits an Axios request promise and unwraps its response payload.
 * @param {Promise<any>} requestPromise
 * @returns {Promise<any>}
 */
export async function apiRequest(requestPromise) {
  const res = await requestPromise;
  return unwrapResponse(res);
}

/**
 * Builds clean query params for paginated list endpoints.
 * @param {{ page?: number, limit?: number, search?: string, [key: string]: unknown }} [params]
 * @param {{ searchKey?: string }} [options]
 * @returns {Record<string, unknown>}
 */
export function buildPaginationParams(params = {}, { searchKey = 'search' } = {}) {
  const { page, limit, search, ...rest } = params;
  const query = {};

  if (page !== undefined && page !== null && page !== '') {
    query.page = Number(page);
  }
  if (limit !== undefined && limit !== null && limit !== '') {
    query.limit = Number(limit);
  }
  if (typeof search === 'string' && search.trim()) {
    query[searchKey] = search.trim();
  }

  for (const [key, val] of Object.entries(rest)) {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      query[key] = val;
    }
  }

  return query;
}

// Attach token from localStorage on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cs_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global error handler – auto-logout on 401 (skip for dev bypass sessions) & attach normalized error
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const token = localStorage.getItem('cs_token');
    const isLoginRequest = err.config?.url?.includes('/auth/login');
    const isLoginPage = window.location.pathname === '/login';
    if (err.response?.status === 401 && !isDevToken(token) && !isLoginRequest && !isLoginPage) {
      localStorage.removeItem('cs_token');
      localStorage.removeItem('cs_user');
      window.location.href = '/login';
    }
    err.normalized = normalizeApiError(err);
    return Promise.reject(err);
  }
);

export default api;

// ── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  changePassword: (data) => api.post('/auth/change-password', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (token, data) => api.post(`/auth/reset-password/${token}`, data),
};

// ── Student ───────────────────────────────────────────────────────────────────
export const studentApi = {
  getProfile: () => api.get('/students/me'),
  updateProfile: (data) => api.put('/students/me', data),
  uploadResume: (formData) =>
    api.post('/students/me/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getResume: () => api.get('/students/me/resume'),
  deleteResume: () => api.delete('/students/me/resume'),
};
