import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth';
import { uploadImage } from '../middleware/upload';
import {
  getAlbums,
  getAlbumById,
  createAlbum,
  updateAlbum,
  deleteAlbum,
} from '../controllers/albumsController';

export const albumsRouter = Router();

albumsRouter.get('/', optionalAuthenticate, getAlbums);
albumsRouter.get('/:id', optionalAuthenticate, getAlbumById);

albumsRouter.post(
  '/',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadImage,
  createAlbum,
);

albumsRouter.put(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN, UserRole.MODERATOR),
  uploadImage,
  updateAlbum,
);

albumsRouter.delete(
  '/:id',
  authenticate,
  requireRole(UserRole.ADMIN, UserRole.SUPERADMIN),
  deleteAlbum,
);
