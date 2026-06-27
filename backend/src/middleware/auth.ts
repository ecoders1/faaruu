import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, TokenPayload } from '../utils/jwt';
import { prisma } from '../utils/prisma';
import { AppError } from './errorHandler';
import { UserRole, UserStatus } from '@prisma/client';

// Extend Express Request type to include authenticated user
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  deviceId?: string | null;
}

/**
 * Extracts Bearer token from the Authorization header.
 */
function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim();
}

/**
 * authenticate – verifies JWT access token and attaches user to req.user.
 * Throws 401 if token is missing, invalid, or the user account is inactive.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(new AppError('Authentication required. Please provide a valid access token.', 401));
    }

    let payload: TokenPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(new AppError('Invalid or expired access token.', 401));
    }

    // Load user from DB to ensure account still active
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        deviceId: true,
      },
    });

    if (!user) {
      return next(new AppError('User account not found.', 401));
    }

    if (user.status === UserStatus.SUSPENDED) {
      return next(new AppError('Your account has been suspended. Contact support.', 403));
    }

    if (user.status === UserStatus.INACTIVE) {
      return next(new AppError('Your account is inactive.', 403));
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * optionalAuthenticate – same as authenticate but does NOT fail if no token is provided.
 * Useful for routes that serve different content to authenticated vs. anonymous users.
 */
export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();

    let payload: TokenPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(); // silently ignore invalid tokens for optional routes
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        deviceId: true,
      },
    });

    if (user && user.status === UserStatus.ACTIVE) {
      req.user = user;
    }

    next();
  } catch {
    next(); // never fail for optional auth
  }
}

/**
 * requireRole – middleware factory that restricts access to specific roles.
 * Must be used after authenticate.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Required role: ${roles.join(' or ')}. Your role: ${req.user.role}`,
          403,
        ),
      );
    }
    next();
  };
}

/**
 * requireVerifiedEmail – ensures the user has verified their email.
 */
export async function requireVerifiedEmail(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { emailVerified: true },
  });

  if (!user?.emailVerified) {
    return next(new AppError('Please verify your email address before proceeding.', 403));
  }

  next();
}

/**
 * requireSelf – ensures the authenticated user is accessing their own resource,
 * or is an admin/superadmin.
 */
export function requireSelf(paramName = 'userId') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    const isAdmin =
      req.user.role === UserRole.ADMIN || req.user.role === UserRole.SUPERADMIN;
    const isSelf = req.params[paramName] === req.user.id;

    if (!isSelf && !isAdmin) {
      return next(new AppError('You are not authorised to access this resource.', 403));
    }

    next();
  };
}
