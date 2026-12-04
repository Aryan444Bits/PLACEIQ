import api, { apiRequest, buildPaginationParams } from '../lib/api';

export const notificationsApi = {
  getNotifications: (params = {}) =>
    apiRequest(api.get('/notifications', { params: buildPaginationParams(params) })),
  getUnreadCount: () => apiRequest(api.get('/notifications/unread-count')),
  markAsRead: (id) => apiRequest(api.patch(`/notifications/${id}/read`)),
  markAllAsRead: () => apiRequest(api.patch('/notifications/read-all')),
};

export default notificationsApi;
