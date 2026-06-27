import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth';
import { uploadImage } from '../middleware/upload';
import {
  getArtists,
  getArtistById,
  createArtist,
  updateArtist,
  deleteArtist,
  getArtistSongs,
  getGroups,
  getGroupById,
  createGroup,
  updateGroup,
  deleteGroup,
  getGroupSongs,
} from '../controllers/artistsController';

export const artistsRouter = Router();

// ── Groups (must be before /:id) ──
artistsRouter.get('/groups', optionalAuthenticate, getGroups);
artistsRouter.get('/groups/:id', optionalAuthenticate, getGroupById);
artistsRouter.get('/groups/:id/songs', optionalAuthenticate, getGroupSongs);

artistsRouter.post(
  '/groups',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadImage,
  createGroup,
);

artistsRouter.put(
  '/groups/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadImage,
  updateGroup,
);

artistsRouter.delete(
  '/groups/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN),
  deleteGroup,
);

// ── Artists ──
artistsRouter.get('/', optionalAuthenticate, getArtists);
artistsRouter.get('/:id', optionalAuthenticate, getArtistById);
artistsRouter.get('/:id/songs', optionalAuthenticate, getArtistSongs);

artistsRouter.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadImage,
  createArtist,
);

artistsRouter.put(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadImage,
  updateArtist,
);

artistsRouter.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN),
  deleteArtist,
);
