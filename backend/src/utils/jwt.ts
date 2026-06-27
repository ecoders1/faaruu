import jwt, { SignOptions, JwtPayload } from 'jsonwebtoken';
import { UserRole } from '@prisma/client';

// ─────────────────────────────────────────────
// Token payload shapes
// ─────────────────────────────────────────────

export interface TokenPayload extends JwtPayload {
  sub: string;        // user ID
  email: string;
  role: UserRole;
  deviceId?: string;
  type: 'access' | 'refresh';
}

export interface AccessTokenPayload extends TokenPayload {
  type: 'access';
}

export interface RefreshTokenPayload extends TokenPayload {
  type: 'refresh';
  jti: string;        // JWT ID for token rotation / revocation
}

// ─────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────

function getSecret(envVar: string): string {
  const secret = process.env[envVar];
  if (!secret) {
    throw new Error(`Environment variable ${envVar} is not set`);
  }
  if (secret.length < 32) {
    throw new Error(`${envVar} must be at least 32 characters long`);
  }
  return secret;
}

const BASE_OPTIONS: Omit<SignOptions, 'expiresIn'> = {
  issuer: process.env.JWT_ISSUER ?? 'apostolic-songs-api',
  audience: process.env.JWT_AUDIENCE ?? 'apostolic-songs-client',
  algorithm: 'HS256',
};

// ─────────────────────────────────────────────
// Sign tokens
// ─────────────────────────────────────────────

export function signAccessToken(
  payload: Omit<AccessTokenPayload, 'type' | 'iat' | 'exp' | 'iss' | 'aud'>,
): string {
  const secret = getSecret('JWT_ACCESS_SECRET');
  const expiresIn = (process.env.JWT_ACCESS_EXPIRES_IN ?? '15m') as SignOptions['expiresIn'];

  return jwt.sign(
    { ...payload, type: 'access' },
    secret,
    { ...BASE_OPTIONS, expiresIn } as SignOptions,
  );
}

export function signRefreshToken(
  payload: Omit<RefreshTokenPayload, 'type' | 'iat' | 'exp' | 'iss' | 'aud'>,
): string {
  const secret = getSecret('JWT_REFRESH_SECRET');
  const expiresIn = (process.env.JWT_REFRESH_EXPIRES_IN ?? '7d') as SignOptions['expiresIn'];

  return jwt.sign(
    { ...payload, type: 'refresh' },
    secret,
    { ...BASE_OPTIONS, expiresIn } as SignOptions,
  );
}

// ─────────────────────────────────────────────
// Verify tokens
// ─────────────────────────────────────────────

export function verifyAccessToken(token: string): AccessTokenPayload {
  const secret = getSecret('JWT_ACCESS_SECRET');
  const decoded = jwt.verify(token, secret, {
    issuer: BASE_OPTIONS.issuer,
    audience: BASE_OPTIONS.audience as string,
    algorithms: ['HS256'],
  }) as AccessTokenPayload;

  if (decoded.type !== 'access') {
    throw new Error('Invalid token type: expected access token');
  }
  if (!decoded.sub) {
    throw new Error('Token missing subject claim');
  }

  return decoded;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const secret = getSecret('JWT_REFRESH_SECRET');
  const decoded = jwt.verify(token, secret, {
    issuer: BASE_OPTIONS.issuer,
    audience: BASE_OPTIONS.audience as string,
    algorithms: ['HS256'],
  }) as RefreshTokenPayload;

  if (decoded.type !== 'refresh') {
    throw new Error('Invalid token type: expected refresh token');
  }
  if (!decoded.sub) {
    throw new Error('Token missing subject claim');
  }
  if (!decoded.jti) {
    throw new Error('Refresh token missing jti claim');
  }

  return decoded;
}

// ─────────────────────────────────────────────
// Decode without verification (for logging etc.)
// ─────────────────────────────────────────────

export function decodeToken(token: string): TokenPayload | null {
  try {
    return jwt.decode(token) as TokenPayload;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────
// Expiry helpers
// ─────────────────────────────────────────────

export function getRefreshTokenExpiryDate(): Date {
  const raw = process.env.JWT_REFRESH_EXPIRES_IN ?? '7d';
  const ms = parseDurationToMs(raw);
  return new Date(Date.now() + ms);
}

function parseDurationToMs(duration: string): number {
  const match = duration.match(/^(\d+)([smhd])$/);
  if (!match) {
    throw new Error(`Invalid duration format: ${duration}`);
  }
  const value = parseInt(match[1], 10);
  const unit = match[2];
  switch (unit) {
    case 's': return value * 1000;
    case 'm': return value * 60 * 1000;
    case 'h': return value * 60 * 60 * 1000;
    case 'd': return value * 24 * 60 * 60 * 1000;
    default: throw new Error(`Unknown duration unit: ${unit}`);
  }
}
