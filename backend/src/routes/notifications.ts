import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  deleteNotification,
} from '../controllers/notificationsController';

export const notificationsRouter = Router();

// All notification routes require authentication
notificationsRouter.use(authenticate);

notificationsRouter.get('/', getNotifications);
notificationsRouter.get('/unread-count', getUnreadCount);
notificationsRouter.post('/read', markAsRead);
notificationsRouter.delete('/:id', deleteNotification);
