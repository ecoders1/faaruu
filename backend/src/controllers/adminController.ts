import { Request, Response, NextFunction } from 'express';
import { UserStatus, UserRole, ContentStatus } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';
import { logger } from '../utils/logger';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function paginationMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

function clientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
    req.socket.remoteAddress ??
    'unknown'
  );
}

// ─────────────────────────────────────────────
// getDashboardStats
// ─────────────────────────────────────────────

export async function getDashboardStats(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const [
      totalUsers,
      totalSongs,
      totalArtists,
      totalGroups,
      totalDownloads,
      pendingUsers,
      playCountAgg,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.song.count({ where: { status: ContentStatus.PUBLISHED } }),
      prisma.artist.count({ where: { status: ContentStatus.PUBLISHED } }),
      prisma.group.count({ where: { status: ContentStatus.PUBLISHED } }),
      prisma.download.count(),
      prisma.user.count({ where: { status: UserStatus.PENDING_VERIFICATION } }),
      prisma.song.aggregate({ _sum: { playCount: true } }),
    ]);

    const totalPlayCount = Number(playCountAgg._sum.playCount ?? 0);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalSongs,
          totalArtists,
          totalGroups,
          totalDownloads,
          pendingUsers,
          totalPlayCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getUsers
// ─────────────────────────────────────────────

export async function getUsers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;
    const { search, role, status, sort = 'desc' } = req.query as Record<string, string | undefined>;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (role) where.role = role;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: sort === 'asc' ? 'asc' : 'desc' },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          language: true,
          emailVerified: true,
          profilePhoto: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: { favorites: true, playlists: true, downloads: true },
          },
        },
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
// getUserById
// ─────────────────────────────────────────────

export async function getUserById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        language: true,
        emailVerified: true,
        profilePhoto: true,
        deviceId: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { favorites: true, playlists: true, downloads: true, history: true },
        },
      },
    });

    if (!user) return next(new AppError('User not found', 404));

    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updateUser
// ─────────────────────────────────────────────

export async function updateUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const { role, status, fullName } = req.body as {
      role?: UserRole;
      status?: UserStatus;
      fullName?: string;
    };

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return next(new AppError('User not found', 404));

    // Prevent non-superadmin from elevating to SUPERADMIN
    if (
      role === UserRole.SUPERADMIN &&
      req.user!.role !== UserRole.SUPERADMIN
    ) {
      return next(new AppError('Only superadmin can assign the SUPERADMIN role', 403));
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (role !== undefined) data.role = role;
    if (status !== undefined) data.status = status;
    if (fullName !== undefined) data.fullName = fullName;

    const user = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true, fullName: true, email: true, role: true, status: true, updatedAt: true,
      },
    });

    const action = role ? 'CHANGE_ROLE' : 'UPDATE';
    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action,
        target: 'user',
        targetId: id,
        details: data,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'User updated', data: { user } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// deleteUser
// ─────────────────────────────────────────────

export async function deleteUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    // Prevent self-deletion
    if (id === req.user!.id) {
      return next(new AppError('You cannot delete your own account via admin panel', 400));
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return next(new AppError('User not found', 404));

    // Only SUPERADMIN can delete ADMIN/SUPERADMIN users
    if (
      (existing.role === UserRole.ADMIN || existing.role === UserRole.SUPERADMIN) &&
      req.user!.role !== UserRole.SUPERADMIN
    ) {
      return next(new AppError('Insufficient privileges to delete this user', 403));
    }

    await prisma.user.delete({ where: { id } });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'DELETE',
        target: 'user',
        targetId: id,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'User deleted' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// approveUser
// ─────────────────────────────────────────────

export async function approveUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return next(new AppError('User not found', 404));

    await prisma.user.update({ where: { id }, data: { status: UserStatus.ACTIVE } });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'UNBAN',
        target: 'user',
        targetId: id,
        details: { previousStatus: existing.status },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'User approved and set to ACTIVE' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// suspendUser
// ─────────────────────────────────────────────

export async function suspendUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    if (id === req.user!.id) {
      return next(new AppError('You cannot suspend your own account', 400));
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return next(new AppError('User not found', 404));

    await prisma.user.update({ where: { id }, data: { status: UserStatus.SUSPENDED } });

    // Revoke all active refresh tokens
    await prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'BAN',
        target: 'user',
        targetId: id,
        details: { reason: req.body.reason ?? 'Admin action' },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'User suspended' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getPendingUsers
// ─────────────────────────────────────────────

export async function getPendingUsers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;

    const where = { status: UserStatus.PENDING_VERIFICATION };

    const [total, items] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, fullName: true, email: true, role: true, status: true,
          emailVerified: true, createdAt: true,
        },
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
// getAuditLogs
// ─────────────────────────────────────────────

export async function getAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;
    const { userId, action, target } = req.query as Record<string, string | undefined>;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (userId) where.userId = userId;
    if (action) where.action = action;
    if (target) where.target = target;

    const [total, items] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, fullName: true, email: true, role: true } },
        },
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
// getAnalytics
// ─────────────────────────────────────────────

export async function getAnalytics(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      mostPlayedSongs,
      mostDownloadedSongs,
      topArtistsByPlay,
      activeUsersCount,
      dailyPlayCounts,
    ] = await Promise.all([
      prisma.song.findMany({
        where: { status: ContentStatus.PUBLISHED },
        orderBy: { playCount: 'desc' },
        take: 10,
        select: {
          id: true, title: true, playCount: true, coverImage: true,
          artist: { select: { id: true, name: true } },
        },
      }),
      prisma.song.findMany({
        where: { status: ContentStatus.PUBLISHED },
        orderBy: { downloadCount: 'desc' },
        take: 10,
        select: {
          id: true, title: true, downloadCount: true, coverImage: true,
          artist: { select: { id: true, name: true } },
        },
      }),
      prisma.artist.findMany({
        where: { status: ContentStatus.PUBLISHED },
        take: 10,
        orderBy: { updatedAt: 'desc' },
        include: { _count: { select: { songs: true } } },
      }),
      prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
      prisma.$queryRaw<Array<{ date: string; count: bigint }>>`
        SELECT DATE(h."playedAt") as date, COUNT(*) as count
        FROM history h
        WHERE h."playedAt" >= ${thirtyDaysAgo}
        GROUP BY DATE(h."playedAt")
        ORDER BY date ASC
      `,
    ]);

    res.status(200).json({
      success: true,
      data: {
        mostPlayedSongs: mostPlayedSongs.map((s) => ({
          ...s,
          playCount: Number(s.playCount),
        })),
        mostDownloadedSongs: mostDownloadedSongs.map((s) => ({
          ...s,
          downloadCount: Number(s.downloadCount),
        })),
        topArtists: topArtistsByPlay,
        activeUsersCount,
        dailyPlayCounts: dailyPlayCounts.map((d) => ({
          date: d.date,
          count: Number(d.count),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getSocialMedia
// ─────────────────────────────────────────────

export async function getSocialMedia(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await prisma.socialMedia.findMany({ orderBy: { platform: 'asc' } });
    res.status(200).json({ success: true, data: { items } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updateSocialMedia
// ─────────────────────────────────────────────

export async function updateSocialMedia(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { platform, url, handle, isActive } = req.body as {
      platform: string;
      url: string;
      handle?: string;
      isActive?: boolean;
    };

    if (!platform || !url) {
      return next(new AppError('platform and url are required', 400));
    }

    const item = await prisma.socialMedia.upsert({
      where: { platform: platform as never },
      update: { url, handle: handle ?? null, isActive: isActive ?? true },
      create: { platform: platform as never, url, handle: handle ?? null, isActive: isActive ?? true },
    });

    res.status(200).json({ success: true, message: 'Social media updated', data: { item } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getSettings
// ─────────────────────────────────────────────

export async function getSettings(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const settings = await prisma.setting.findMany({ orderBy: [{ category: 'asc' }, { key: 'asc' }] });
    res.status(200).json({ success: true, data: { settings } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getSingleSetting
// ─────────────────────────────────────────────

export async function getSingleSetting(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { key } = req.params;

    const setting = await prisma.setting.findUnique({ where: { key } });
    if (!setting) return next(new AppError('Setting not found', 404));

    res.status(200).json({ success: true, data: { setting } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updateSettings
// ─────────────────────────────────────────────

export async function updateSettings(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { settings } = req.body as {
      settings: Array<{ key: string; value: string; category?: string }>;
    };

    if (!Array.isArray(settings) || settings.length === 0) {
      return next(new AppError('settings array is required', 400));
    }

    const updated = await prisma.$transaction(
      settings.map((s) =>
        prisma.setting.upsert({
          where: { key: s.key },
          update: { value: s.value, category: s.category ?? 'general' },
          create: { key: s.key, value: s.value, category: s.category ?? 'general' },
        }),
      ),
    );

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'UPDATE',
        target: 'settings',
        details: { keys: settings.map((s) => s.key) },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'Settings updated', data: { settings: updated } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// createAdminNotification
// ─────────────────────────────────────────────

export async function createAdminNotification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { title, message, type, link, userId: targetUserId } = req.body as {
      title: string;
      message: string;
      type?: string;
      link?: string;
      userId?: string;
    };

    if (!title || !message) {
      return next(new AppError('title and message are required', 400));
    }

    const notifType = (type ?? 'INFO') as 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'NEW_SONG' | 'NEW_ALBUM' | 'SYSTEM';

    if (targetUserId) {
      // Send to a single user
      const user = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
      if (!user) return next(new AppError('Target user not found', 404));

      await prisma.notification.create({
        data: { userId: targetUserId, title, message, type: notifType, link: link ?? null },
      });

      res.status(201).json({ success: true, message: 'Notification sent to user' });
    } else {
      // Broadcast to all active users in batches
      const BATCH_SIZE = 500;
      let skip = 0;
      let created = 0;

      // eslint-disable-next-line no-constant-condition
      while (true) {
        const users = await prisma.user.findMany({
          where: { status: UserStatus.ACTIVE },
          select: { id: true },
          skip,
          take: BATCH_SIZE,
        });

        if (users.length === 0) break;

        await prisma.notification.createMany({
          data: users.map((u) => ({
            userId: u.id,
            title,
            message,
            type: notifType,
            link: link ?? null,
          })),
        });

        created += users.length;
        skip += BATCH_SIZE;
        if (users.length < BATCH_SIZE) break;
      }

      logger.info(`Admin broadcast notification sent to ${created} users`);
      res.status(201).json({
        success: true,
        message: `Notification broadcast to ${created} users`,
        data: { sentTo: created },
      });
    }
  } catch (error) {
    next(error);
  }
}
