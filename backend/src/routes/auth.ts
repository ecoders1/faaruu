import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
  changePassword,
  getMe,
} from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  changePasswordSchema,
} from '../utils/validators';

export const authRouter = Router();

// ─────────────────────────────────────────────
// Auth-specific rate limiter (stricter)
// ─────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 900_000),
  max: Number(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS ?? 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
  keyGenerator: (req) =>
    req.headers['x-forwarded-for']?.toString() ?? req.ip ?? 'unknown',
});

// ─────────────────────────────────────────────
// Public routes
// ─────────────────────────────────────────────

/**
 * POST /api/v1/auth/register
 * Create a new user account
 */
authRouter.post('/register', authLimiter, validate(registerSchema), register);

/**
 * POST /api/v1/auth/login
 * Authenticate with email + password
 */
authRouter.post('/login', authLimiter, validate(loginSchema), login);

/**
 * POST /api/v1/auth/refresh
 * Exchange a refresh token for a new access token
 */
authRouter.post('/refresh', validate(refreshTokenSchema), refreshToken);

/**
 * POST /api/v1/auth/forgot-password
 * Request a password-reset email
 */
authRouter.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  forgotPassword,
);

/**
 * POST /api/v1/auth/reset-password
 * Reset password using token from email
 */
authRouter.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);

/**
 * POST /api/v1/auth/verify-email
 * Verify email address using token
 */
authRouter.post('/verify-email', validate(verifyEmailSchema), verifyEmail);

// ─────────────────────────────────────────────
// Authenticated routes
// ─────────────────────────────────────────────

/**
 * GET /api/v1/auth/me
 * Get current authenticated user profile
 */
authRouter.get('/me', authenticate, getMe);

/**
 * POST /api/v1/auth/logout
 * Revoke the current refresh token
 */
authRouter.post('/logout', authenticate, validate(refreshTokenSchema), logout);

/**
 * POST /api/v1/auth/logout-all
 * Revoke all refresh tokens for the current user
 */
authRouter.post('/logout-all', authenticate, logoutAll);

/**
 * POST /api/v1/auth/resend-verification
 * Resend email verification link
 */
authRouter.post('/resend-verification', authLimiter, authenticate, resendVerification);

/**
 * POST /api/v1/auth/change-password
 * Change password (requires current password)
 */
authRouter.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  changePassword,
);
