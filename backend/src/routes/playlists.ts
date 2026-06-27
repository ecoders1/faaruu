import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createPlaylistSchema, updatePlaylistSchema } from '../utils/validators';
import {
  getPlaylists,
  getPlaylistById,
  createPlaylist,
  updatePlaylist,
  deletePlaylist,
  addSongToPlaylist,
  removeSongFromPlaylist,
  reorderPlaylistSongs,
} from '../controllers/playlistsController';

export const playlistsRouter = Router();

// All playlist routes require authentication
playlistsRouter.use(authenticate);

playlistsRouter.get('/', getPlaylists);
playlistsRouter.get('/:id', getPlaylistById);
playlistsRouter.post('/', validate(createPlaylistSchema), createPlaylist);
playlistsRouter.put('/:id', validate(updatePlaylistSchema), updatePlaylist);
playlistsRouter.delete('/:id', deletePlaylist);
playlistsRouter.post('/:id/songs', addSongToPlaylist);
playlistsRouter.delete('/:id/songs/:songId', removeSongFromPlaylist);
playlistsRouter.put('/:id/reorder', reorderPlaylistSongs);
