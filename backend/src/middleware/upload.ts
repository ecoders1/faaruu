import multer, { FileFilterCallback, StorageEngine } from 'multer';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from './errorHandler';

// ─────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? './uploads';
const AUDIO_DIR = path.join(UPLOAD_DIR, 'audio');
const IMAGE_DIR = path.join(UPLOAD_DIR, 'images');
const TEMP_DIR = path.join(UPLOAD_DIR, 'temp');

const MAX_AUDIO_BYTES =
  Number(process.env.MAX_AUDIO_SIZE_MB ?? 50) * 1024 * 1024;
const MAX_IMAGE_BYTES =
  Number(process.env.MAX_IMAGE_SIZE_MB ?? 5) * 1024 * 1024;

const ALLOWED_AUDIO_MIMES = (
  process.env.ALLOWED_AUDIO_TYPES ??
  'audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/flac,audio/aac'
)
  .split(',')
  .map((t) => t.trim());

const ALLOWED_IMAGE_MIMES = (
  process.env.ALLOWED_IMAGE_TYPES ?? 'image/jpeg,image/png,image/webp'
)
  .split(',')
  .map((t) => t.trim());

const ALLOWED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.flac', '.aac', '.m4a'];
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

// ─────────────────────────────────────────────
// Ensure directories exist
// ─────────────────────────────────────────────
[AUDIO_DIR, IMAGE_DIR, TEMP_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// ─────────────────────────────────────────────
// Storage Engines
// ─────────────────────────────────────────────

function createDiskStorage(destination: string): StorageEngine {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, destination);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uniqueName = `${uuidv4()}${ext}`;
      cb(null, uniqueName);
    },
  });
}

// ─────────────────────────────────────────────
// File Filters
// ─────────────────────────────────────────────

function audioFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
): void {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeOk = ALLOWED_AUDIO_MIMES.includes(file.mimetype);
  const extOk = ALLOWED_AUDIO_EXTENSIONS.includes(ext);

  if (mimeOk && extOk) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        `Invalid audio file. Allowed formats: ${ALLOWED_AUDIO_EXTENSIONS.join(', ')}`,
        400,
      ) as unknown as null,
      false,
    );
  }
}

function imageFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
): void {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeOk = ALLOWED_IMAGE_MIMES.includes(file.mimetype);
  const extOk = ALLOWED_IMAGE_EXTENSIONS.includes(ext);

  if (mimeOk && extOk) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        `Invalid image file. Allowed formats: ${ALLOWED_IMAGE_EXTENSIONS.join(', ')}`,
        400,
      ) as unknown as null,
      false,
    );
  }
}

function combinedFileFilter(
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback,
): void {
  const ext = path.extname(file.originalname).toLowerCase();
  const isAudio =
    ALLOWED_AUDIO_MIMES.includes(file.mimetype) &&
    ALLOWED_AUDIO_EXTENSIONS.includes(ext);
  const isImage =
    ALLOWED_IMAGE_MIMES.includes(file.mimetype) &&
    ALLOWED_IMAGE_EXTENSIONS.includes(ext);

  if (isAudio || isImage) {
    cb(null, true);
  } else {
    cb(
      new AppError('Invalid file type. Only audio and image files are allowed.', 400) as unknown as null,
      false,
    );
  }
}

// ─────────────────────────────────────────────
// Multer instances
// ─────────────────────────────────────────────

/**
 * Upload a single audio file (field name: "audio")
 */
export const uploadAudio = multer({
  storage: createDiskStorage(AUDIO_DIR),
  limits: { fileSize: MAX_AUDIO_BYTES, files: 1 },
  fileFilter: audioFileFilter,
}).single('audio');

/**
 * Upload a single image file (field name: "image")
 */
export const uploadImage = multer({
  storage: createDiskStorage(IMAGE_DIR),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: imageFileFilter,
}).single('image');

/**
 * Upload both audio + cover image in one request.
 * Fields: "audio" (required), "coverImage" (optional)
 */
export const uploadSongWithCover = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      if (ALLOWED_AUDIO_MIMES.includes(file.mimetype)) {
        cb(null, AUDIO_DIR);
      } else {
        cb(null, IMAGE_DIR);
      }
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${uuidv4()}${ext}`);
    },
  }),
  limits: {
    fileSize: MAX_AUDIO_BYTES, // audio cap; image checked in controller
    files: 2,
  },
  fileFilter: combinedFileFilter,
}).fields([
  { name: 'audio', maxCount: 1 },
  { name: 'coverImage', maxCount: 1 },
]);

/**
 * Upload a profile photo (field name: "profilePhoto")
 */
export const uploadProfilePhoto = multer({
  storage: createDiskStorage(IMAGE_DIR),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: imageFileFilter,
}).single('profilePhoto');

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

/**
 * Build a public URL for an uploaded file.
 */
export function getFileUrl(filePath: string): string {
  const baseUrl = process.env.APP_URL ?? 'http://localhost:5000';
  // Convert absolute path to relative uploads path
  const relativePath = filePath.replace(/\\/g, '/').split('uploads/').pop();
  return `${baseUrl}/uploads/${relativePath}`;
}

/**
 * Safely delete a file from disk (non-throwing).
 */
export function deleteFile(filePath: string): void {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // silently ignore deletion errors
  }
}
