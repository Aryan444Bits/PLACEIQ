import { Router } from 'express';
import {
  getNotificationHistory,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const notificationRouter = Router();

notificationRouter.use(authenticate);
notificationRouter.get('/unread-count', getUnreadNotificationCount);
notificationRouter.get('/history', getNotificationHistory);
notificationRouter.patch('/read-all', markAllNotificationsAsRead);
notificationRouter.patch('/:id/read', markNotificationAsRead);
notificationRouter.get('/', listNotifications);

export default notificationRouter;
