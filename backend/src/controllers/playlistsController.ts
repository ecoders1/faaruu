import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';
import { getFileUrl } from '../middleware/upload';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function paginationMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

function mapSong(s: {
  id: string;
  title: string;
  coverImage: string | null;
  duration: number;
  audioDuration: number | null;
  playCount: bigint;
  category: string;
  language: string;
  artist?: { id: string; name: string } | null;
  group?: { id: string; name: string } | null;
}) {
  return {
    ...s,
    coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
    playCount: Number(s.playCount),
  };
}

// ─────────────────────────────────────────────
// getPlaylists
// ─────────────────────────────────────────────

export async function getPlaylists(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;

    const [total, items] = await Promise.all([
      prisma.playlist.count({ where: { userId } }),
      prisma.playlist.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          _count: { select: { songs: true } },
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items: items.map((p) => ({
          ...p,
          coverImage: p.coverImage ? getFileUrl(p.coverImage) : null,
        })),
        pagination: paginationMeta(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getPlaylistById
// ─────────────────────────────────────────────

export async function getPlaylistById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const playlist = await prisma.playlist.findUnique({
      where: { id },
      include: {
        songs: {
          orderBy: { order: 'asc' },
          include: {
            song: {
              select: {
                id: true,
                title: true,
                coverImage: true,
                duration: true,
                audioDuration: true,
                playCount: true,
                category: true,
                language: true,
                artist: { select: { id: true, name: true } },
                group: { select: { id: true, name: true } },
              },
            },
          },
        },
        _count: { select: { songs: true } },
      },
    });

    if (!playlist) return next(new AppError('Playlist not found', 404));

    if (playlist.userId !== userId && !playlist.isPublic) {
      return next(new AppError('You do not have access to this playlist', 403));
    }

    res.status(200).json({
      success: true,
      data: {
        playlist: {
          ...playlist,
          coverImage: playlist.coverImage ? getFileUrl(playlist.coverImage) : null,
          songs: playlist.songs.map((ps) => ({
            id: ps.id,
            order: ps.order,
            addedAt: ps.addedAt,
            song: mapSong(ps.song),
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// createPlaylist
// ─────────────────────────────────────────────

export async function createPlaylist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { name, description, isPublic } = req.body as {
      name: string;
      description?: string;
      isPublic?: boolean;
    };

    const playlist = await prisma.playlist.create({
      data: {
        userId,
        name,
        description: description ?? null,
        isPublic: isPublic ?? false,
      },
      include: { _count: { select: { songs: true } } },
    });

    res.status(201).json({
      success: true,
      message: 'Playlist created successfully',
      data: { playlist },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updatePlaylist
// ─────────────────────────────────────────────

export async function updatePlaylist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const existing = await prisma.playlist.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Playlist not found', 404));
    if (existing.userId !== userId) return next(new AppError('You do not own this playlist', 403));

    const { name, description, isPublic } = req.body as {
      name?: string;
      description?: string;
      isPublic?: boolean;
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (isPublic !== undefined) data.isPublic = isPublic;

    const playlist = await prisma.playlist.update({
      where: { id },
      data,
      include: { _count: { select: { songs: true } } },
    });

    res.status(200).json({
      success: true,
      message: 'Playlist updated successfully',
      data: { playlist },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// deletePlaylist
// ─────────────────────────────────────────────

export async function deletePlaylist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const existing = await prisma.playlist.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Playlist not found', 404));
    if (existing.userId !== userId) return next(new AppError('You do not own this playlist', 403));

    await prisma.playlist.delete({ where: { id } });

    res.status(200).json({ success: true, message: 'Playlist deleted successfully' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// addSongToPlaylist
// ─────────────────────────────────────────────

export async function addSongToPlaylist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id: playlistId } = req.params;
    const userId = req.user!.id;
    const { songId, order } = req.body as { songId: string; order?: number };

    const playlist = await prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) return next(new AppError('Playlist not found', 404));
    if (playlist.userId !== userId) return next(new AppError('You do not own this playlist', 403));

    const song = await prisma.song.findUnique({ where: { id: songId }, select: { id: true } });
    if (!song) return next(new AppError('Song not found', 404));

    const existing = await prisma.playlistSong.findUnique({
      where: { playlistId_songId: { playlistId, songId } },
    });
    if (existing) return next(new AppError('Song already in playlist', 409));

    // Auto-assign order if not provided
    let songOrder = order;
    if (songOrder === undefined) {
      const maxOrder = await prisma.playlistSong.aggregate({
        where: { playlistId },
        _max: { order: true },
      });
      songOrder = (maxOrder._max.order ?? -1) + 1;
    }

    const entry = await prisma.playlistSong.create({
      data: { playlistId, songId, order: songOrder },
    });

    res.status(201).json({
      success: true,
      message: 'Song added to playlist',
      data: { entry },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// removeSongFromPlaylist
// ─────────────────────────────────────────────

export async function removeSongFromPlaylist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id: playlistId, songId } = req.params;
    const userId = req.user!.id;

    const playlist = await prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) return next(new AppError('Playlist not found', 404));
    if (playlist.userId !== userId) return next(new AppError('You do not own this playlist', 403));

    const entry = await prisma.playlistSong.findUnique({
      where: { playlistId_songId: { playlistId, songId } },
    });
    if (!entry) return next(new AppError('Song not found in playlist', 404));

    await prisma.playlistSong.delete({
      where: { playlistId_songId: { playlistId, songId } },
    });

    res.status(200).json({ success: true, message: 'Song removed from playlist' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// reorderPlaylistSongs
// ─────────────────────────────────────────────

export async function reorderPlaylistSongs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id: playlistId } = req.params;
    const userId = req.user!.id;
    const { songs } = req.body as { songs: Array<{ songId: string; order: number }> };

    if (!Array.isArray(songs) || songs.length === 0) {
      return next(new AppError('songs array is required', 400));
    }

    const playlist = await prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) return next(new AppError('Playlist not found', 404));
    if (playlist.userId !== userId) return next(new AppError('You do not own this playlist', 403));

    await prisma.$transaction(
      songs.map((s) =>
        prisma.playlistSong.updateMany({
          where: { playlistId, songId: s.songId },
          data: { order: s.order },
        }),
      ),
    );

    res.status(200).json({ success: true, message: 'Playlist reordered successfully' });
  } catch (error) {
    next(error);
  }
}
