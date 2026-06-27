import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth';
import { uploadSongWithCover, uploadImage } from '../middleware/upload';
import {
  getSongs,
  getSongById,
  createSong,
  updateSong,
  deleteSong,
  streamAudio,
  downloadSong,
  toggleFavorite,
  getFavorites,
  getPopularSongs,
  getRecentlyAdded,
  getRecommendedSongs,
  getContinueListening,
  updatePlaybackPosition,
} from '../controllers/songsController';

export const songsRouter = Router();

// ── Public / optionally authenticated ──
songsRouter.get('/', optionalAuthenticate, getSongs);
songsRouter.get('/popular', optionalAuthenticate, getPopularSongs);
songsRouter.get('/recently-added', optionalAuthenticate, getRecentlyAdded);

// ── Authenticated ──
songsRouter.get('/recommended', authenticate, getRecommendedSongs);
songsRouter.get('/continue-listening', authenticate, getContinueListening);
songsRouter.get('/favorites', authenticate, getFavorites);

// ── Single song (must come after named routes) ──
songsRouter.get('/:id', optionalAuthenticate, getSongById);
songsRouter.get('/:id/stream', optionalAuthenticate, streamAudio);
songsRouter.get('/:id/download', authenticate, downloadSong);

// ── Mutations ──
songsRouter.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadSongWithCover,
  createSong,
);

songsRouter.put(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadImage,
  updateSong,
);

songsRouter.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN),
  deleteSong,
);

songsRouter.post('/:id/favorite', authenticate, toggleFavorite);
songsRouter.post('/:id/position', authenticate, updatePlaybackPosition);
