import { Request, Response, NextFunction } from 'express';
import argon2 from 'argon2';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { UserRole, UserStatus } from '@prisma/client';

import { prisma } from '../utils/prisma';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  getRefreshTokenExpiryDate,
} from '../utils/jwt';
import { AppError } from '../middleware/errorHandler';
import { sendPasswordResetEmail, sendVerificationEmail } from '../utils/mailer';
import { logger } from '../utils/logger';
import type {
  RegisterInput,
  LoginInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  ChangePasswordInput,
} from '../utils/validators';

// ─────────────────────────────────────────────
// Argon2 options
// ─────────────────────────────────────────────

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: Number(process.env.ARGON2_MEMORY_COST ?? 65536),
  timeCost: Number(process.env.ARGON2_TIME_COST ?? 3),
  parallelism: Number(process.env.ARGON2_PARALLELISM ?? 4),
};

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function buildTokenPair(
  userId: string,
  email: string,
  role: UserRole,
  deviceId?: string | null,
): { accessToken: string; refreshToken: string } {
  const jti = uuidv4();
  const accessToken = signAccessToken({ sub: userId, email, role, deviceId: deviceId ?? undefined, type: 'access' });
  const refreshToken = signRefreshToken({ sub: userId, email, role, deviceId: deviceId ?? undefined, type: 'refresh', jti });
  return { accessToken, refreshToken };
}

function clientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
    req.socket.remoteAddress ??
    'unknown'
  );
}

// ─────────────────────────────────────────────
// register
// ─────────────────────────────────────────────

export async function register(
  req: Request<object, object, RegisterInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { fullName, email, phone, password, language, deviceId } = req.body;

    // Check duplicate email
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return next(new AppError('An account with this email already exists', 409, 'DUPLICATE_EMAIL'));
    }

    // Check duplicate phone
    if (phone) {
      const existingPhone = await prisma.user.findUnique({ where: { phone } });
      if (existingPhone) {
        return next(new AppError('An account with this phone number already exists', 409, 'DUPLICATE_PHONE'));
      }
    }

    const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);
    const emailVerifyToken = crypto.randomBytes(32).toString('hex');

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        phone,
        passwordHash,
        language,
        deviceId,
        emailVerifyToken,
        status: UserStatus.PENDING_VERIFICATION,
        role: UserRole.USER,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        status: true,
        language: true,
        createdAt: true,
      },
    });

    // Send verification email (non-blocking)
    sendVerificationEmail(email, fullName, emailVerifyToken).catch((err) =>
      logger.error('Failed to send verification email:', err),
    );

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'CREATE',
        target: 'user',
        targetId: user.id,
        details: { email, fullName },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please verify your email.',
      data: { user },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// login
// ─────────────────────────────────────────────

export async function login(
  req: Request<object, object, LoginInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, password, deviceId, rememberMe } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        role: true,
        status: true,
        deviceId: true,
        emailVerified: true,
        language: true,
        profilePhoto: true,
      },
    });

    // Use constant-time comparison to prevent timing attacks
    const dummyHash = '$argon2id$v=19$m=65536,t=3,p=4$dummysalt12345678$dummyhash1234567890123456789012345678901234';
    const passwordToVerify = user?.passwordHash ?? dummyHash;

    let passwordValid: boolean;
    try {
      passwordValid = await argon2.verify(passwordToVerify, password);
    } catch {
      passwordValid = false;
    }

    if (!user || !passwordValid) {
      return next(new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS'));
    }

    if (user.status === UserStatus.SUSPENDED) {
      return next(new AppError('Your account has been suspended. Contact support.', 403, 'ACCOUNT_SUSPENDED'));
    }

    if (user.status === UserStatus.INACTIVE) {
      return next(new AppError('Your account is inactive', 403, 'ACCOUNT_INACTIVE'));
    }

    const { accessToken, refreshToken: rawRefreshToken } = buildTokenPair(
      user.id,
      user.email,
      user.role,
      deviceId,
    );

    const jti = (require('../utils/jwt').verifyRefreshToken(rawRefreshToken) as { jti: string }).jti;

    // Extend expiry if rememberMe
    const expiresAt = rememberMe
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
      : getRefreshTokenExpiryDate();

    await prisma.refreshToken.create({
      data: {
        id: jti,
        token: rawRefreshToken,
        userId: user.id,
        deviceId: deviceId ?? null,
        userAgent: req.headers['user-agent'] ?? null,
        ipAddress: clientIp(req),
        expiresAt,
      },
    });

    // Update deviceId if provided
    if (deviceId && user.deviceId !== deviceId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { deviceId },
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'LOGIN',
        target: 'auth',
        details: { deviceId },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        accessToken,
        refreshToken: rawRefreshToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          status: user.status,
          language: user.language,
          profilePhoto: user.profilePhoto,
          emailVerified: user.emailVerified,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// refreshToken
// ─────────────────────────────────────────────

export async function refreshToken(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { refreshToken: token } = req.body as { refreshToken: string };

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      return next(new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN'));
    }

    const storedToken = await prisma.refreshToken.findUnique({
      where: { id: payload.jti },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            deviceId: true,
          },
        },
      },
    });

    if (!storedToken || storedToken.revokedAt) {
      // Potential token reuse – revoke all tokens for safety
      if (storedToken?.revokedAt) {
        await prisma.refreshToken.updateMany({
          where: { userId: payload.sub, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        logger.warn(`Refresh token reuse detected for user ${payload.sub}`);
      }
      return next(new AppError('Refresh token is invalid or has been revoked', 401, 'TOKEN_REVOKED'));
    }

    if (storedToken.expiresAt < new Date()) {
      return next(new AppError('Refresh token has expired. Please log in again.', 401, 'TOKEN_EXPIRED'));
    }

    if (storedToken.user.status === UserStatus.SUSPENDED) {
      return next(new AppError('Account suspended', 403, 'ACCOUNT_SUSPENDED'));
    }

    // Token rotation – revoke old, issue new
    await prisma.refreshToken.update({
      where: { id: payload.jti },
      data: { revokedAt: new Date() },
    });

    const { accessToken, refreshToken: newRefreshToken } = buildTokenPair(
      storedToken.user.id,
      storedToken.user.email,
      storedToken.user.role,
      storedToken.user.deviceId,
    );

    const newPayload = verifyRefreshToken(newRefreshToken);

    await prisma.refreshToken.create({
      data: {
        id: newPayload.jti,
        token: newRefreshToken,
        userId: storedToken.user.id,
        deviceId: storedToken.deviceId,
        userAgent: storedToken.userAgent,
        ipAddress: clientIp(req),
        expiresAt: getRefreshTokenExpiryDate(),
      },
    });

    res.status(200).json({
      success: true,
      data: { accessToken, refreshToken: newRefreshToken },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// logout
// ─────────────────────────────────────────────

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { refreshToken: token } = req.body as { refreshToken: string };

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      // Still return success – token may already be expired
      res.status(200).json({ success: true, message: 'Logged out successfully' });
      return;
    }

    await prisma.refreshToken.updateMany({
      where: { id: payload.jti, userId: req.user!.id },
      data: { revokedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'LOGOUT',
        target: 'auth',
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// logoutAll
// ─────────────────────────────────────────────

export async function logoutAll(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await prisma.refreshToken.updateMany({
      where: { userId: req.user!.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    res.status(200).json({ success: true, message: 'Logged out from all devices' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// forgotPassword
// ─────────────────────────────────────────────

export async function forgotPassword(
  req: Request<object, object, ForgotPasswordInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, fullName: true, email: true, status: true },
    });

    // Always return success to prevent email enumeration
    const SUCCESS_RESPONSE = {
      success: true,
      message: 'If an account exists with this email, a reset link has been sent.',
    };

    if (!user || user.status === UserStatus.SUSPENDED) {
      res.status(200).json(SUCCESS_RESPONSE);
      return;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const expiresMinutes = Number(process.env.PASSWORD_RESET_TOKEN_EXPIRES_MIN ?? 30);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: resetToken,
        passwordResetExpires: new Date(Date.now() + expiresMinutes * 60 * 1000),
      },
    });

    sendPasswordResetEmail(user.email, user.fullName, resetToken).catch((err) =>
      logger.error('Failed to send password reset email:', err),
    );

    res.status(200).json(SUCCESS_RESPONSE);
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// resetPassword
// ─────────────────────────────────────────────

export async function resetPassword(
  req: Request<object, object, ResetPasswordInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { token, password } = req.body;

    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: token,
        passwordResetExpires: { gt: new Date() },
      },
      select: { id: true, email: true, status: true },
    });

    if (!user) {
      return next(new AppError('Password reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN'));
    }

    const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordResetToken: null,
          passwordResetExpires: null,
          status: UserStatus.ACTIVE,
        },
      }),
      // Revoke all refresh tokens on password reset
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'RESET_PASSWORD',
        target: 'auth',
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({
      success: true,
      message: 'Password reset successful. Please log in with your new password.',
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// verifyEmail
// ─────────────────────────────────────────────

export async function verifyEmail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { token } = req.body as { token: string };

    const user = await prisma.user.findFirst({
      where: { emailVerifyToken: token },
      select: { id: true, emailVerified: true },
    });

    if (!user) {
      return next(new AppError('Invalid email verification token', 400, 'INVALID_VERIFY_TOKEN'));
    }

    if (user.emailVerified) {
      res.status(200).json({ success: true, message: 'Email already verified' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifyToken: null,
        status: UserStatus.ACTIVE,
      },
    });

    res.status(200).json({ success: true, message: 'Email verified successfully' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// resendVerification
// ─────────────────────────────────────────────

export async function resendVerification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, emailVerified: true },
    });

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    if (user.emailVerified) {
      res.status(200).json({ success: true, message: 'Email is already verified' });
      return;
    }

    const emailVerifyToken = crypto.randomBytes(32).toString('hex');
    await prisma.user.update({
      where: { id: userId },
      data: { emailVerifyToken },
    });

    sendVerificationEmail(user.email, user.fullName, emailVerifyToken).catch((err) =>
      logger.error('Failed to resend verification email:', err),
    );

    res.status(200).json({
      success: true,
      message: 'Verification email resent. Please check your inbox.',
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// changePassword
// ─────────────────────────────────────────────

export async function changePassword(
  req: Request<object, object, ChangePasswordInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    const isValid = await argon2.verify(user.passwordHash, currentPassword);
    if (!isValid) {
      return next(new AppError('Current password is incorrect', 400, 'WRONG_PASSWORD'));
    }

    const passwordHash = await argon2.hash(newPassword, ARGON2_OPTIONS);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        userId,
        action: 'RESET_PASSWORD',
        target: 'auth',
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({
      success: true,
      message: 'Password changed successfully. Please log in again.',
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getMe
// ─────────────────────────────────────────────

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        language: true,
        profilePhoto: true,
        emailVerified: true,
        deviceId: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            favorites: true,
            playlists: true,
            downloads: true,
          },
        },
      },
    });

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
}
