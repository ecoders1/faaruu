import nodemailer, { Transporter } from 'nodemailer';
import { logger } from './logger';

// ─────────────────────────────────────────────
// Config helpers
// ─────────────────────────────────────────────

function getSmtpConfig() {
  return {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    fromName: process.env.SMTP_FROM_NAME ?? 'Apostolic Songs',
    fromEmail: process.env.SMTP_FROM_EMAIL ?? 'noreply@apostolicsongs.com',
  };
}

function isSmtpConfigured(): boolean {
  const cfg = getSmtpConfig();
  return !!(cfg.host && cfg.user && cfg.pass);
}

let _transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!_transporter) {
    const cfg = getSmtpConfig();
    _transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });
  }
  return _transporter;
}

// ─────────────────────────────────────────────
// HTML helpers
// ─────────────────────────────────────────────

function baseTemplate(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { margin: 0; padding: 0; background: #f4f4f7; font-family: Arial, sans-serif; }
    .wrapper { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .header { background: #1a1a2e; padding: 32px 40px; text-align: center; }
    .header h1 { margin: 0; color: #e0c46c; font-size: 24px; }
    .content { padding: 32px 40px; color: #333333; font-size: 15px; line-height: 1.6; }
    .button { display: inline-block; margin: 24px 0; padding: 14px 32px; background: #e0c46c; color: #1a1a2e; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 15px; }
    .footer { background: #f4f4f7; padding: 20px 40px; text-align: center; color: #888888; font-size: 12px; }
    .note { margin-top: 20px; padding: 12px; background: #f9f9f9; border-left: 3px solid #e0c46c; font-size: 13px; color: #666; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header"><h1>🎵 Apostolic Songs</h1></div>
    <div class="content">${bodyHtml}</div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Apostolic Songs. All rights reserved.</p>
      <p>If you did not request this email, please ignore it.</p>
    </div>
  </div>
</body>
</html>`;
}

// ─────────────────────────────────────────────
// sendVerificationEmail
// ─────────────────────────────────────────────

export async function sendVerificationEmail(
  email: string,
  name: string,
  token: string,
): Promise<void> {
  if (!isSmtpConfigured()) {
    logger.warn('SMTP not configured – skipping sendVerificationEmail');
    return;
  }

  const appUrl = process.env.APP_URL ?? 'http://localhost:5173';
  const verifyUrl = `${appUrl}/verify-email?token=${encodeURIComponent(token)}`;

  const bodyHtml = `
    <p>Hi <strong>${name}</strong>,</p>
    <p>Thank you for registering with <strong>Apostolic Songs</strong>. Please verify your email address to activate your account.</p>
    <p style="text-align:center;">
      <a href="${verifyUrl}" class="button">Verify Email Address</a>
    </p>
    <div class="note">
      <p>Or copy and paste this link into your browser:</p>
      <p><a href="${verifyUrl}">${verifyUrl}</a></p>
    </div>
    <p>This link expires in <strong>24 hours</strong>.</p>
  `;

  const cfg = getSmtpConfig();

  try {
    await getTransporter().sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
      to: email,
      subject: 'Verify your Apostolic Songs account',
      html: baseTemplate('Email Verification', bodyHtml),
      text: `Hi ${name},\n\nPlease verify your email by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    });
    logger.info(`Verification email sent to ${email}`);
  } catch (error) {
    logger.error('Failed to send verification email:', { email, error });
    throw error;
  }
}

// ─────────────────────────────────────────────
// sendPasswordResetEmail
// ─────────────────────────────────────────────

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  token: string,
): Promise<void> {
  if (!isSmtpConfigured()) {
    logger.warn('SMTP not configured – skipping sendPasswordResetEmail');
    return;
  }

  const resetBaseUrl =
    process.env.PASSWORD_RESET_URL ??
    `${process.env.APP_URL ?? 'http://localhost:5173'}/reset-password`;
  const resetUrl = `${resetBaseUrl}?token=${encodeURIComponent(token)}`;
  const expiresMinutes = Number(process.env.PASSWORD_RESET_TOKEN_EXPIRES_MIN ?? 30);

  const bodyHtml = `
    <p>Hi <strong>${name}</strong>,</p>
    <p>We received a request to reset the password for your <strong>Apostolic Songs</strong> account.</p>
    <p style="text-align:center;">
      <a href="${resetUrl}" class="button">Reset Password</a>
    </p>
    <div class="note">
      <p>Or copy and paste this link into your browser:</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
    </div>
    <p>This link expires in <strong>${expiresMinutes} minutes</strong>.</p>
    <p>If you did not request a password reset, please ignore this email. Your password will not be changed.</p>
  `;

  const cfg = getSmtpConfig();

  try {
    await getTransporter().sendMail({
      from: `"${cfg.fromName}" <${cfg.fromEmail}>`,
      to: email,
      subject: 'Reset your Apostolic Songs password',
      html: baseTemplate('Password Reset', bodyHtml),
      text: `Hi ${name},\n\nReset your password by visiting:\n${resetUrl}\n\nThis link expires in ${expiresMinutes} minutes.`,
    });
    logger.info(`Password reset email sent to ${email}`);
  } catch (error) {
    logger.error('Failed to send password reset email:', { email, error });
    throw error;
  }
}
