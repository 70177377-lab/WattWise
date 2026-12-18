import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').trim().replace(/\/+$/, '');
const API_BASE_URL = /^https?:\/\//i.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('wattwise_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/api/auth/')) {
      localStorage.removeItem('wattwise_token');
      window.dispatchEvent(new Event('wattwise-unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const extractErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join(', ');
  }
  return err?.message || fallback;
};

export const authAPI = {
  register: (data) => api.post('/api/auth/register', data),
  login: (data) => api.post('/api/auth/login', data),
  me: () => api.get('/api/auth/me'),
};

export const dashboardAPI = {
  get: (period = 'daily') => api.get('/api/dashboard', { params: { period } }),
};

export const energyAPI = {
  listConsumption: () => api.get('/api/energy/consumption'),
  addConsumption: (data) => api.post('/api/energy/consumption', data),
  deleteConsumption: (id) => api.delete(`/api/energy/consumption/${id}`),
  getAnalytics: () => api.get('/api/energy/analytics'),
  loadDemo: () => api.post('/api/energy/demo/load'),
  clearDemo: () => api.delete('/api/energy/demo/clear'),
};

export const billAPI = {
  calculate: (data) => api.post('/api/bill/calculate', data),
  history: () => api.get('/api/bill/history'),
};

export const applianceAPI = {
  list: () => api.get('/api/appliances'),
  create: (data) => api.post('/api/appliances', data),
  update: (id, data) => api.put(`/api/appliances/${id}`, data),
  remove: (id) => api.delete(`/api/appliances/${id}`),
};

export const aiAPI = {
  chat: (message) => api.post('/api/ai/chat', { message }),
  history: () => api.get('/api/ai/history'),
  clearHistory: () => api.delete('/api/ai/history'),
  generateRecommendations: () => api.post('/api/ai/recommendations'),
};

export const recommendationAPI = {
  list: () => api.get('/api/recommendations'),
  updateStatus: (id, status) => api.patch(`/api/recommendations/${id}`, { status }),
};

export const notificationAPI = {
  list: () => api.get('/api/notifications'),
  markRead: (id) => api.patch(`/api/notifications/${id}/read`),
  markAllRead: () => api.post('/api/notifications/read-all'),
  remove: (id) => api.delete(`/api/notifications/${id}`),
};

export const profileAPI = {
  updateProfile: (data) => api.put('/api/profile', data),
  changePassword: (data) => api.post('/api/profile/change-password', data),
  getSettings: () => api.get('/api/settings'),
  updateSettings: (data) => api.put('/api/settings', data),
};

export const intelligenceAPI = {
  getDetective: () => api.get('/api/ai/detective'),
  getSavingPlan: () => api.get('/api/ai/saving-plan'),
  generateSavingPlan: () => api.post('/api/ai/saving-plan/generate'),
  toggleSavingTask: (taskId, isCompleted) =>
    api.patch(`/api/ai/saving-plan/tasks/${taskId}`, { is_completed: isCompleted }),
  getBillSimulator: () => api.get('/api/ai/bill-simulator'),
  runBillSimulator: (data) => api.post('/api/ai/bill-simulator', data),
  getApplianceHealth: () => api.get('/api/ai/appliance-health'),
  logApplianceSnapshot: (applianceId, data) =>
    api.post(`/api/ai/appliance-health/${applianceId}/snapshot`, data),
  getCoachHistory: () => api.get('/api/ai/coach/history'),
  coachChat: (message, language = 'auto') =>
    api.post('/api/ai/coach/chat', { message, language }),
  clearCoachHistory: () => api.delete('/api/ai/coach/history'),
};

export default api;
