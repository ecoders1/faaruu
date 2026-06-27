import { z } from 'zod';
import { Language, SongCategory, UserRole, Visibility, Platform } from '@prisma/client';

// ─────────────────────────────────────────────
// Reusable field schemas
// ─────────────────────────────────────────────

const emailSchema = z
  .string({ required_error: 'Email is required' })
  .email('Invalid email address')
  .max(255, 'Email must be at most 255 characters')
  .toLowerCase()
  .trim();

const passwordSchema = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_\-#])/,
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  );

const uuidSchema = z.string().uuid('Invalid ID format');

const phoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format')
  .optional();

const paginationSchema = z.object({
  page: z
    .string()
    .optional()
    .transform((v) => Math.max(1, parseInt(v ?? '1', 10)))
    .refine((v) => !isNaN(v), 'Page must be a number'),
  limit: z
    .string()
    .optional()
    .transform((v) => Math.min(100, Math.max(1, parseInt(v ?? '20', 10))))
    .refine((v) => !isNaN(v), 'Limit must be a number'),
  search: z.string().max(200).trim().optional(),
  sort: z.enum(['asc', 'desc']).optional().default('desc'),
  sortBy: z.string().max(50).trim().optional(),
});

// ─────────────────────────────────────────────
// Auth schemas
// ─────────────────────────────────────────────

export const registerSchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required' })
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name must be at most 100 characters')
      .trim(),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Confirm password is required' }),
    language: z.nativeEnum(Language).optional().default(Language.AFAAN_OROMO),
    deviceId: z.string().max(255).optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
  deviceId: z.string().max(255).optional(),
  rememberMe: z.boolean().optional().default(false),
});

export const refreshTokenSchema = z.object({
  refreshToken: z
    .string({ required_error: 'Refresh token is required' })
    .min(1, 'Refresh token is required'),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string({ required_error: 'Reset token is required' }).min(1),
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Confirm password is required' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: 'Current password is required' }).min(1),
    newPassword: passwordSchema,
    confirmNewPassword: z.string({ required_error: 'Confirm new password is required' }),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });

export const verifyEmailSchema = z.object({
  token: z.string({ required_error: 'Verification token is required' }).min(1),
});

// ─────────────────────────────────────────────
// Song schemas
// ─────────────────────────────────────────────

export const createSongSchema = z.object({
  title: z
    .string({ required_error: 'Song title is required' })
    .min(1, 'Title is required')
    .max(255, 'Title must be at most 255 characters')
    .trim(),
  artistId: uuidSchema.optional(),
  groupId: uuidSchema.optional(),
  albumId: uuidSchema.optional(),
  category: z.nativeEnum(SongCategory).optional().default(SongCategory.WORSHIP),
  language: z.nativeEnum(Language).optional().default(Language.AFAAN_OROMO),
  year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 1)
    .optional(),
  trackNumber: z.number().int().min(1).max(999).optional(),
  tags: z.array(z.string().max(50)).max(20).optional().default([]),
  visibility: z.nativeEnum(Visibility).optional().default(Visibility.PUBLIC),
  lyrics: z
    .array(
      z.object({
        content: z.string().min(1).max(50000),
        language: z.nativeEnum(Language),
      }),
    )
    .optional()
    .default([]),
});

export const updateSongSchema = createSongSchema.partial().extend({
  status: z
    .enum(['DRAFT', 'PUBLISHED', 'ARCHIVED', 'PENDING_REVIEW'])
    .optional(),
});

export const songQuerySchema = paginationSchema.extend({
  category: z.nativeEnum(SongCategory).optional(),
  language: z.nativeEnum(Language).optional(),
  artistId: uuidSchema.optional(),
  groupId: uuidSchema.optional(),
  albumId: uuidSchema.optional(),
  year: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : undefined)),
  tags: z.string().optional().transform((v) => (v ? v.split(',').map((t) => t.trim()) : undefined)),
  visibility: z.nativeEnum(Visibility).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED', 'PENDING_REVIEW']).optional(),
});

// ─────────────────────────────────────────────
// Artist schemas
// ─────────────────────────────────────────────

export const createArtistSchema = z.object({
  name: z
    .string({ required_error: 'Artist name is required' })
    .min(1)
    .max(255)
    .trim(),
  bio: z.string().max(5000).optional(),
  language: z.nativeEnum(Language).optional().default(Language.AFAAN_OROMO),
});

export const updateArtistSchema = createArtistSchema.partial();

// ─────────────────────────────────────────────
// Album schemas
// ─────────────────────────────────────────────

export const createAlbumSchema = z.object({
  title: z.string({ required_error: 'Album title is required' }).min(1).max(255).trim(),
  artistId: uuidSchema.optional(),
  groupId: uuidSchema.optional(),
  year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 1)
    .optional(),
  language: z.nativeEnum(Language).optional().default(Language.AFAAN_OROMO),
  description: z.string().max(5000).optional(),
});

export const updateAlbumSchema = createAlbumSchema.partial();

// ─────────────────────────────────────────────
// Playlist schemas
// ─────────────────────────────────────────────

export const createPlaylistSchema = z.object({
  name: z.string({ required_error: 'Playlist name is required' }).min(1).max(255).trim(),
  description: z.string().max(2000).optional(),
  isPublic: z.boolean().optional().default(false),
});

export const updatePlaylistSchema = createPlaylistSchema.partial();

export const addSongToPlaylistSchema = z.object({
  songId: uuidSchema,
  order: z.number().int().min(0).optional(),
});

// ─────────────────────────────────────────────
// User / Profile schemas
// ─────────────────────────────────────────────

export const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(100).trim().optional(),
  phone: phoneSchema,
  language: z.nativeEnum(Language).optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.nativeEnum(UserRole),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
  reason: z.string().max(500).optional(),
});

// ─────────────────────────────────────────────
// Admin schemas
// ─────────────────────────────────────────────

export const adminUserQuerySchema = paginationSchema.extend({
  role: z.nativeEnum(UserRole).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION']).optional(),
});

export const updateSettingSchema = z.object({
  key: z.string().min(1).max(100),
  value: z.string().max(10000),
  category: z.string().max(50).optional(),
});

export const bulkUpdateSettingsSchema = z.object({
  settings: z.array(updateSettingSchema).min(1).max(50),
});

export const createSocialMediaSchema = z.object({
  platform: z.nativeEnum(Platform),
  url: z.string().url('Invalid URL').max(2000),
  handle: z.string().max(100).optional(),
});

// ─────────────────────────────────────────────
// Notification schema
// ─────────────────────────────────────────────

export const markNotificationsReadSchema = z.object({
  ids: z.array(uuidSchema).optional(),
  all: z.boolean().optional().default(false),
});

// ─────────────────────────────────────────────
// Export types
// ─────────────────────────────────────────────

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type CreateSongInput = z.infer<typeof createSongSchema>;
export type UpdateSongInput = z.infer<typeof updateSongSchema>;
export type SongQueryInput = z.infer<typeof songQuerySchema>;
export type CreateArtistInput = z.infer<typeof createArtistSchema>;
export type UpdateArtistInput = z.infer<typeof updateArtistSchema>;
export type CreateAlbumInput = z.infer<typeof createAlbumSchema>;
export type CreatePlaylistInput = z.infer<typeof createPlaylistSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
