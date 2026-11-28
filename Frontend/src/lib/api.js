import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
});

// Attach token from localStorage on every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cs_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global error handler – auto-logout on 401 (skip for dev bypass sessions)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const token = localStorage.getItem('cs_token');
    if (err.response?.status === 401 && token !== 'dev-bypass-token') {
      localStorage.removeItem('cs_token');
      localStorage.removeItem('cs_user');
      window.location.href = '/login';
    }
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
