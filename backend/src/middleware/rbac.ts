import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from './errorHandler';

// ─────────────────────────────────────────────
// Static permission map (seed data mirrors DB)
// ─────────────────────────────────────────────

export const PERMISSIONS = {
  // Songs
  SONG_READ: 'song:read',
  SONG_CREATE: 'song:create',
  SONG_UPDATE: 'song:update',
  SONG_DELETE: 'song:delete',
  SONG_PUBLISH: 'song:publish',
  SONG_STREAM: 'song:stream',
  SONG_DOWNLOAD: 'song:download',

  // Artists
  ARTIST_READ: 'artist:read',
  ARTIST_CREATE: 'artist:create',
  ARTIST_UPDATE: 'artist:update',
  ARTIST_DELETE: 'artist:delete',

  // Albums
  ALBUM_READ: 'album:read',
  ALBUM_CREATE: 'album:create',
  ALBUM_UPDATE: 'album:update',
  ALBUM_DELETE: 'album:delete',

  // Users
  USER_READ: 'user:read',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',
  USER_BAN: 'user:ban',
  USER_CHANGE_ROLE: 'user:change_role',

  // Playlists
  PLAYLIST_READ: 'playlist:read',
  PLAYLIST_CREATE: 'playlist:create',
  PLAYLIST_UPDATE: 'playlist:update',
  PLAYLIST_DELETE: 'playlist:delete',

  // Admin
  ADMIN_DASHBOARD: 'admin:dashboard',
  ADMIN_ANALYTICS: 'admin:analytics',
  ADMIN_SETTINGS: 'admin:settings',
  ADMIN_AUDIT_LOGS: 'admin:audit_logs',
  ADMIN_REPORTS: 'admin:reports',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

// Role → permissions mapping (in-memory fast check)
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.SUPERADMIN]: Object.values(PERMISSIONS) as Permission[],
  [UserRole.ADMIN]: [
    PERMISSIONS.SONG_READ,
    PERMISSIONS.SONG_CREATE,
    PERMISSIONS.SONG_UPDATE,
    PERMISSIONS.SONG_DELETE,
    PERMISSIONS.SONG_PUBLISH,
    PERMISSIONS.SONG_STREAM,
    PERMISSIONS.SONG_DOWNLOAD,
    PERMISSIONS.ARTIST_READ,
    PERMISSIONS.ARTIST_CREATE,
    PERMISSIONS.ARTIST_UPDATE,
    PERMISSIONS.ARTIST_DELETE,
    PERMISSIONS.ALBUM_READ,
    PERMISSIONS.ALBUM_CREATE,
    PERMISSIONS.ALBUM_UPDATE,
    PERMISSIONS.ALBUM_DELETE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.USER_UPDATE,
    PERMISSIONS.USER_BAN,
    PERMISSIONS.PLAYLIST_READ,
    PERMISSIONS.PLAYLIST_CREATE,
    PERMISSIONS.PLAYLIST_UPDATE,
    PERMISSIONS.PLAYLIST_DELETE,
    PERMISSIONS.ADMIN_DASHBOARD,
    PERMISSIONS.ADMIN_ANALYTICS,
    PERMISSIONS.ADMIN_SETTINGS,
    PERMISSIONS.ADMIN_AUDIT_LOGS,
    PERMISSIONS.ADMIN_REPORTS,
  ],
  [UserRole.MODERATOR]: [
    PERMISSIONS.SONG_READ,
    PERMISSIONS.SONG_UPDATE,
    PERMISSIONS.SONG_PUBLISH,
    PERMISSIONS.SONG_STREAM,
    PERMISSIONS.SONG_DOWNLOAD,
    PERMISSIONS.ARTIST_READ,
    PERMISSIONS.ARTIST_UPDATE,
    PERMISSIONS.ALBUM_READ,
    PERMISSIONS.ALBUM_UPDATE,
    PERMISSIONS.USER_READ,
    PERMISSIONS.PLAYLIST_READ,
    PERMISSIONS.ADMIN_DASHBOARD,
    PERMISSIONS.ADMIN_ANALYTICS,
  ],
  [UserRole.ARTIST]: [
    PERMISSIONS.SONG_READ,
    PERMISSIONS.SONG_CREATE,
    PERMISSIONS.SONG_UPDATE,
    PERMISSIONS.SONG_STREAM,
    PERMISSIONS.SONG_DOWNLOAD,
    PERMISSIONS.ARTIST_READ,
    PERMISSIONS.ALBUM_READ,
    PERMISSIONS.ALBUM_CREATE,
    PERMISSIONS.ALBUM_UPDATE,
    PERMISSIONS.PLAYLIST_READ,
    PERMISSIONS.PLAYLIST_CREATE,
    PERMISSIONS.PLAYLIST_UPDATE,
    PERMISSIONS.PLAYLIST_DELETE,
  ],
  [UserRole.USER]: [
    PERMISSIONS.SONG_READ,
    PERMISSIONS.SONG_STREAM,
    PERMISSIONS.SONG_DOWNLOAD,
    PERMISSIONS.ARTIST_READ,
    PERMISSIONS.ALBUM_READ,
    PERMISSIONS.PLAYLIST_READ,
    PERMISSIONS.PLAYLIST_CREATE,
    PERMISSIONS.PLAYLIST_UPDATE,
    PERMISSIONS.PLAYLIST_DELETE,
  ],
};

/**
 * Check if a role has a given permission (in-memory, no DB hit).
 */
export function roleHasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

/**
 * requirePermission middleware factory.
 * Checks in-memory permission map for fast short-circuit,
 * then optionally verifies against the DB for fine-grained overrides.
 */
export function requirePermission(permission: Permission, checkDb = false) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        return next(new AppError('Authentication required.', 401));
      }

      // Fast in-memory check
      const allowed = roleHasPermission(req.user.role, permission);
      if (!allowed) {
        return next(
          new AppError(
            `You do not have permission to perform this action. Required: ${permission}`,
            403,
          ),
        );
      }

      // Optional DB-level fine-grained check
      if (checkDb) {
        const dbPermission = await prisma.permission.findUnique({
          where: { name: permission },
          include: {
            roles: {
              include: { role: true },
            },
          },
        });

        if (dbPermission) {
          const roleNames = dbPermission.roles.map((rp) => rp.role.name);
          if (!roleNames.includes(req.user.role)) {
            return next(
              new AppError('You do not have the required database-level permission.', 403),
            );
          }
        }
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * requireAnyPermission – passes if the user has AT LEAST ONE of the given permissions.
 */
export function requireAnyPermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    const hasAny = permissions.some((p) => roleHasPermission(req.user!.role, p));
    if (!hasAny) {
      return next(
        new AppError(
          `You need at least one of these permissions: ${permissions.join(', ')}`,
          403,
        ),
      );
    }

    next();
  };
}

/**
 * requireAllPermissions – passes only if the user has ALL given permissions.
 */
export function requireAllPermissions(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    const missingPermissions = permissions.filter(
      (p) => !roleHasPermission(req.user!.role, p),
    );

    if (missingPermissions.length > 0) {
      return next(
        new AppError(
          `Missing required permissions: ${missingPermissions.join(', ')}`,
          403,
        ),
      );
    }

    next();
  };
}
