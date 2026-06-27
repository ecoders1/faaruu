import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function paginationMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

// ─────────────────────────────────────────────
// getNotifications
// ─────────────────────────────────────────────

export async function getNotifications(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;
    const unreadOnly = req.query.unread === 'true';

    const where = {
      userId,
      ...(unreadOnly ? { read: false } : {}),
    };

    const [total, items] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: { items, pagination: paginationMeta(page, limit, total) },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// markAsRead
// ─────────────────────────────────────────────

export async function markAsRead(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { ids, all } = req.body as { ids?: string[]; all?: boolean };

    if (all) {
      await prisma.notification.updateMany({
        where: { userId, read: false },
        data: { read: true },
      });
      res.status(200).json({ success: true, message: 'All notifications marked as read' });
      return;
    }

    if (!ids || ids.length === 0) {
      return next(new AppError('Provide ids or set all to true', 400));
    }

    await prisma.notification.updateMany({
      where: { userId, id: { in: ids } },
      data: { read: true },
    });

    res.status(200).json({ success: true, message: 'Notifications marked as read' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// deleteNotification
// ─────────────────────────────────────────────

export async function deleteNotification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const notification = await prisma.notification.findUnique({ where: { id } });
    if (!notification) return next(new AppError('Notification not found', 404));
    if (notification.userId !== userId) {
      return next(new AppError('You do not have access to this notification', 403));
    }

    await prisma.notification.delete({ where: { id } });

    res.status(200).json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getUnreadCount
// ─────────────────────────────────────────────

export async function getUnreadCount(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;

    const count = await prisma.notification.count({
      where: { userId, read: false },
    });

    res.status(200).json({ success: true, data: { count } });
  } catch (error) {
    next(error);
  }
}
