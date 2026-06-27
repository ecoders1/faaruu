import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { authenticate, requireRole } from '../middleware/auth';
import {
  getDashboardStats,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  approveUser,
  suspendUser,
  getAuditLogs,
  getAnalytics,
  getSocialMedia,
  updateSocialMedia,
  getSettings,
  updateSettings,
  getSingleSetting,
  createAdminNotification,
  getPendingUsers,
} from '../controllers/adminController';

export const adminRouter = Router();

// All admin routes require authentication + at minimum MODERATOR role
const adminAuth = [
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
];

// Stricter: only ADMIN / SUPERADMIN
const strictAuth = [
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN),
];

// ── Dashboard & analytics ──
adminRouter.get('/dashboard', ...adminAuth, getDashboardStats);
adminRouter.get('/analytics', ...adminAuth, getAnalytics);
adminRouter.get('/audit-logs', ...adminAuth, getAuditLogs);

// ── Users ──
adminRouter.get('/users', ...adminAuth, getUsers);
adminRouter.get('/users/pending', ...adminAuth, getPendingUsers);
adminRouter.get('/users/:id', ...adminAuth, getUserById);
adminRouter.put('/users/:id', ...adminAuth, updateUser);
adminRouter.delete('/users/:id', ...strictAuth, deleteUser);
adminRouter.post('/users/:id/approve', ...adminAuth, approveUser);
adminRouter.post('/users/:id/suspend', ...adminAuth, suspendUser);

// ── Social media ──
adminRouter.get('/social-media', ...adminAuth, getSocialMedia);
adminRouter.put('/social-media', ...adminAuth, updateSocialMedia);

// ── Settings ──
adminRouter.get('/settings', ...adminAuth, getSettings);
adminRouter.put('/settings', ...adminAuth, updateSettings);
adminRouter.get('/settings/:key', ...adminAuth, getSingleSetting);

// ── Notifications ──
adminRouter.post('/notifications', ...adminAuth, createAdminNotification);
