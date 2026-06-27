import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { ContentStatus, UserRole, Visibility } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';
import { getFileUrl } from '../middleware/upload';
import { logger } from '../utils/logger';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function paginationMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

function isPrivileged(role?: UserRole): boolean {
  return (
    role === UserRole.ADMIN ||
    role === UserRole.SUPERADMIN ||
    role === UserRole.MODERATOR
  );
}

function clientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
    req.socket.remoteAddress ??
    'unknown'
  );
}

const FIVE_YEARS_MS = 5 * 365 * 24 * 60 * 60 * 1000;

// ─────────────────────────────────────────────
// getSongs
// ─────────────────────────────────────────────

export async function getSongs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;

    const {
      category,
      language,
      artistId,
      groupId,
      albumId,
      search,
      year,
      tags,
      age,
      sortBy = 'uploadedAt',
      sort = 'desc',
    } = req.query as Record<string, string | undefined>;

    const privileged = isPrivileged(req.user?.role);

    // Build where clause
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};

    if (!privileged) {
      where.status = ContentStatus.PUBLISHED;
      where.visibility = Visibility.PUBLIC;
    }

    if (category) where.category = category;
    if (language) where.language = language;
    if (artistId) where.artistId = artistId;
    if (groupId) where.groupId = groupId;
    if (albumId) where.albumId = albumId;
    if (year) where.year = parseInt(year, 10);

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { tags: { has: search } },
      ];
    }

    if (tags) {
      const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean);
      if (tagList.length) where.tags = { hasSome: tagList };
    }

    if (age === 'new') {
      where.uploadedAt = { gte: new Date(Date.now() - FIVE_YEARS_MS) };
    } else if (age === 'old') {
      where.uploadedAt = { lt: new Date(Date.now() - FIVE_YEARS_MS) };
    }

    const orderBy: Record<string, string> = {};
    const allowedSortFields = ['title', 'uploadedAt', 'playCount', 'downloadCount', 'year'];
    const safeSort = allowedSortFields.includes(sortBy) ? sortBy : 'uploadedAt';
    orderBy[safeSort] = sort === 'asc' ? 'asc' : 'desc';

    const [total, items] = await Promise.all([
      prisma.song.count({ where }),
      prisma.song.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          artist: { select: { id: true, name: true, image: true } },
          group: { select: { id: true, name: true, image: true } },
          album: { select: { id: true, title: true, coverImage: true } },
        },
      }),
    ]);

    const songs = items.map((s) => ({
      ...s,
      audioUrl: undefined,
      coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
      playCount: Number(s.playCount),
      downloadCount: Number(s.downloadCount),
      audioSize: s.audioSize ? Number(s.audioSize) : null,
    }));

    res.status(200).json({
      success: true,
      data: { items: songs, pagination: paginationMeta(page, limit, total) },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getSongById
// ─────────────────────────────────────────────

export async function getSongById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const privileged = isPrivileged(req.user?.role);

    const song = await prisma.song.findUnique({
      where: { id },
      include: {
        artist: { select: { id: true, name: true, image: true, bio: true } },
        group: { select: { id: true, name: true, image: true, description: true } },
        album: { select: { id: true, title: true, coverImage: true, year: true } },
        lyrics: { select: { id: true, content: true, language: true } },
      },
    });

    if (!song) return next(new AppError('Song not found', 404));

    if (
      !privileged &&
      (song.status !== ContentStatus.PUBLISHED || song.visibility !== Visibility.PUBLIC)
    ) {
      return next(new AppError('Song not found', 404));
    }

    // Increment playCount (non-blocking)
    prisma.song
      .update({ where: { id }, data: { playCount: { increment: 1 } } })
      .catch((err: unknown) => logger.error('Failed to increment playCount', err));

    res.status(200).json({
      success: true,
      data: {
        song: {
          ...song,
          audioUrl: undefined,
          coverImage: song.coverImage ? getFileUrl(song.coverImage) : null,
          album: song.album
            ? {
                ...song.album,
                coverImage: song.album.coverImage
                  ? getFileUrl(song.album.coverImage)
                  : null,
              }
            : null,
          playCount: Number(song.playCount),
          downloadCount: Number(song.downloadCount),
          audioSize: song.audioSize ? Number(song.audioSize) : null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// createSong
// ─────────────────────────────────────────────

export async function createSong(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const {
      title,
      artistId,
      groupId,
      albumId,
      category,
      language,
      year,
      trackNumber,
      tags,
      visibility,
      lyrics,
    } = req.body;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const audioFile = files?.audio?.[0] ?? (req.file?.fieldname === 'audio' ? req.file : undefined);
    const coverFile = files?.coverImage?.[0];

    if (!audioFile) {
      return next(new AppError('Audio file is required', 400));
    }

    const audioUrl = audioFile.path;
    const audioSize = BigInt(audioFile.size);
    const audioFormat = path.extname(audioFile.originalname).replace('.', '').toLowerCase();
    const coverImage = coverFile ? coverFile.path : null;

    const song = await prisma.song.create({
      data: {
        title,
        artistId: artistId ?? null,
        groupId: groupId ?? null,
        albumId: albumId ?? null,
        audioUrl,
        audioSize,
        audioFormat,
        coverImage,
        category: category ?? 'WORSHIP',
        language: language ?? 'AFAAN_OROMO',
        year: year ? parseInt(year, 10) : null,
        trackNumber: trackNumber ? parseInt(trackNumber, 10) : null,
        tags: Array.isArray(tags) ? tags : tags ? [tags] : [],
        visibility: visibility ?? 'PUBLIC',
        status: ContentStatus.DRAFT,
        uploadedById: req.user!.id,
        lyrics: lyrics?.length
          ? {
              create: lyrics.map((l: { content: string; language: string }) => ({
                content: l.content,
                language: l.language,
              })),
            }
          : undefined,
      },
      include: {
        artist: { select: { id: true, name: true } },
        group: { select: { id: true, name: true } },
        album: { select: { id: true, title: true } },
        lyrics: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'UPLOAD',
        target: 'song',
        targetId: song.id,
        details: { title },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(201).json({
      success: true,
      message: 'Song created successfully',
      data: {
        song: {
          ...song,
          audioUrl: undefined,
          coverImage: song.coverImage ? getFileUrl(song.coverImage) : null,
          audioSize: Number(audioSize),
          playCount: 0,
          downloadCount: 0,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updateSong
// ─────────────────────────────────────────────

export async function updateSong(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const existing = await prisma.song.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Song not found', 404));

    const {
      title,
      artistId,
      groupId,
      albumId,
      category,
      language,
      year,
      trackNumber,
      tags,
      visibility,
      status,
      lyrics,
    } = req.body;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const coverFile = files?.coverImage?.[0];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (title !== undefined) data.title = title;
    if (artistId !== undefined) data.artistId = artistId || null;
    if (groupId !== undefined) data.groupId = groupId || null;
    if (albumId !== undefined) data.albumId = albumId || null;
    if (category !== undefined) data.category = category;
    if (language !== undefined) data.language = language;
    if (year !== undefined) data.year = year ? parseInt(year, 10) : null;
    if (trackNumber !== undefined) data.trackNumber = trackNumber ? parseInt(trackNumber, 10) : null;
    if (tags !== undefined) data.tags = Array.isArray(tags) ? tags : tags ? [tags] : [];
    if (visibility !== undefined) data.visibility = visibility;
    if (status !== undefined) data.status = status;
    if (coverFile) data.coverImage = coverFile.path;

    if (lyrics !== undefined) {
      await prisma.lyric.deleteMany({ where: { songId: id } });
      if (Array.isArray(lyrics) && lyrics.length) {
        data.lyrics = {
          create: lyrics.map((l: { content: string; language: string }) => ({
            content: l.content,
            language: l.language,
          })),
        };
      }
    }

    const song = await prisma.song.update({
      where: { id },
      data,
      include: {
        artist: { select: { id: true, name: true } },
        group: { select: { id: true, name: true } },
        album: { select: { id: true, title: true } },
        lyrics: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'UPDATE',
        target: 'song',
        targetId: id,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({
      success: true,
      message: 'Song updated successfully',
      data: {
        song: {
          ...song,
          audioUrl: undefined,
          coverImage: song.coverImage ? getFileUrl(song.coverImage) : null,
          playCount: Number(song.playCount),
          downloadCount: Number(song.downloadCount),
          audioSize: song.audioSize ? Number(song.audioSize) : null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// deleteSong
// ─────────────────────────────────────────────

export async function deleteSong(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const existing = await prisma.song.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Song not found', 404));

    await prisma.song.update({
      where: { id },
      data: { status: ContentStatus.ARCHIVED },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'DELETE',
        target: 'song',
        targetId: id,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'Song archived successfully' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// streamAudio
// ─────────────────────────────────────────────

export async function streamAudio(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const privileged = isPrivileged(req.user?.role);

    const song = await prisma.song.findUnique({
      where: { id },
      select: {
        id: true,
        audioUrl: true,
        audioSize: true,
        audioFormat: true,
        status: true,
        visibility: true,
      },
    });

    if (!song) return next(new AppError('Song not found', 404));

    if (
      !privileged &&
      (song.status !== ContentStatus.PUBLISHED || song.visibility !== Visibility.PUBLIC)
    ) {
      return next(new AppError('Song not found', 404));
    }

    const filePath = song.audioUrl;
    if (!filePath || !fs.existsSync(filePath)) {
      return next(new AppError('Audio file not found on server', 404));
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const mimeMap: Record<string, string> = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
      flac: 'audio/flac',
      aac: 'audio/aac',
      m4a: 'audio/mp4',
    };
    const ext = (song.audioFormat ?? path.extname(filePath).replace('.', '')).toLowerCase();
    const contentType = mimeMap[ext] ?? 'audio/mpeg';

    const rangeHeader = req.headers.range;

    if (rangeHeader) {
      const parts = rangeHeader.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (start >= fileSize || end >= fileSize || start > end) {
        res.status(416).set('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.status(206).set({
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': String(chunkSize),
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
      });

      const stream = fs.createReadStream(filePath, { start, end });
      stream.pipe(res);
      stream.on('error', (err) => {
        logger.error('Stream error', err);
        if (!res.headersSent) {
          next(new AppError('Error streaming audio', 500));
        }
      });
    } else {
      res.status(200).set({
        'Content-Length': String(fileSize),
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-cache',
      });
      const stream = fs.createReadStream(filePath);
      stream.pipe(res);
      stream.on('error', (err) => {
        logger.error('Stream error', err);
        if (!res.headersSent) {
          next(new AppError('Error streaming audio', 500));
        }
      });
    }
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// downloadSong
// ─────────────────────────────────────────────

export async function downloadSong(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    const song = await prisma.song.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        audioUrl: true,
        audioFormat: true,
        status: true,
        visibility: true,
      },
    });

    if (!song) return next(new AppError('Song not found', 404));
    if (
      song.status !== ContentStatus.PUBLISHED ||
      song.visibility !== Visibility.PUBLIC
    ) {
      return next(new AppError('Song not available for download', 403));
    }

    const filePath = song.audioUrl;
    if (!filePath || !fs.existsSync(filePath)) {
      return next(new AppError('Audio file not found on server', 404));
    }

    // Record download and increment counter (non-blocking)
    Promise.all([
      prisma.download.create({
        data: { userId, songId: id, ipAddress: clientIp(req) },
      }),
      prisma.song.update({
        where: { id },
        data: { downloadCount: { increment: 1 } },
      }),
    ]).catch((err: unknown) => logger.error('Failed to record download', err));

    const ext = song.audioFormat ?? path.extname(filePath).replace('.', '') ?? 'mp3';
    const safeTitle = song.title.replace(/[^a-z0-9\s-]/gi, '').trim().replace(/\s+/g, '-');
    const filename = `${safeTitle}.${ext}`;

    res.set({
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Type': 'application/octet-stream',
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
    stream.on('error', (err) => {
      logger.error('Download stream error', err);
      if (!res.headersSent) next(new AppError('Error downloading file', 500));
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// toggleFavorite
// ─────────────────────────────────────────────

export async function toggleFavorite(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id: songId } = req.params;
    const userId = req.user!.id;

    const song = await prisma.song.findUnique({ where: { id: songId }, select: { id: true } });
    if (!song) return next(new AppError('Song not found', 404));

    const existing = await prisma.favorite.findUnique({
      where: { userId_songId: { userId, songId } },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { userId_songId: { userId, songId } } });
      res.status(200).json({ success: true, data: { favorited: false } });
    } else {
      await prisma.favorite.create({ data: { userId, songId } });
      res.status(200).json({ success: true, data: { favorited: true } });
    }
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getFavorites
// ─────────────────────────────────────────────

export async function getFavorites(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;

    const [total, favorites] = await Promise.all([
      prisma.favorite.count({ where: { userId } }),
      prisma.favorite.findMany({
        where: { userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          song: {
            include: {
              artist: { select: { id: true, name: true, image: true } },
              group: { select: { id: true, name: true, image: true } },
              album: { select: { id: true, title: true, coverImage: true } },
            },
          },
        },
      }),
    ]);

    const songs = favorites.map((f) => ({
      ...f.song,
      audioUrl: undefined,
      coverImage: f.song.coverImage ? getFileUrl(f.song.coverImage) : null,
      playCount: Number(f.song.playCount),
      downloadCount: Number(f.song.downloadCount),
      audioSize: f.song.audioSize ? Number(f.song.audioSize) : null,
      favoritedAt: f.createdAt,
    }));

    res.status(200).json({
      success: true,
      data: { items: songs, pagination: paginationMeta(page, limit, total) },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getPopularSongs
// ─────────────────────────────────────────────

export async function getPopularSongs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));

    const songs = await prisma.song.findMany({
      where: { status: ContentStatus.PUBLISHED, visibility: Visibility.PUBLIC },
      orderBy: { playCount: 'desc' },
      take: limit,
      include: {
        artist: { select: { id: true, name: true, image: true } },
        group: { select: { id: true, name: true, image: true } },
        album: { select: { id: true, title: true, coverImage: true } },
      },
    });

    res.status(200).json({
      success: true,
      data: {
        items: songs.map((s) => ({
          ...s,
          audioUrl: undefined,
          coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
          playCount: Number(s.playCount),
          downloadCount: Number(s.downloadCount),
          audioSize: s.audioSize ? Number(s.audioSize) : null,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getRecentlyAdded
// ─────────────────────────────────────────────

export async function getRecentlyAdded(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));

    const songs = await prisma.song.findMany({
      where: { status: ContentStatus.PUBLISHED, visibility: Visibility.PUBLIC },
      orderBy: { uploadedAt: 'desc' },
      take: limit,
      include: {
        artist: { select: { id: true, name: true, image: true } },
        group: { select: { id: true, name: true, image: true } },
        album: { select: { id: true, title: true, coverImage: true } },
      },
    });

    res.status(200).json({
      success: true,
      data: {
        items: songs.map((s) => ({
          ...s,
          audioUrl: undefined,
          coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
          playCount: Number(s.playCount),
          downloadCount: Number(s.downloadCount),
          audioSize: s.audioSize ? Number(s.audioSize) : null,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getRecommendedSongs
// ─────────────────────────────────────────────

export async function getRecommendedSongs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));

    // Find user's most played category from history
    const historyRaw = await prisma.$queryRaw<Array<{ category: string; count: bigint }>>`
      SELECT s.category, COUNT(*) as count
      FROM history h
      JOIN songs s ON s.id = h."songId"
      WHERE h."userId" = ${userId}
      GROUP BY s.category
      ORDER BY count DESC
      LIMIT 1
    `;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {
      status: ContentStatus.PUBLISHED,
      visibility: Visibility.PUBLIC,
    };

    if (historyRaw.length > 0) {
      where.category = historyRaw[0].category;
    }

    const songs = await prisma.song.findMany({
      where,
      orderBy: { playCount: 'desc' },
      take: limit,
      include: {
        artist: { select: { id: true, name: true, image: true } },
        group: { select: { id: true, name: true, image: true } },
        album: { select: { id: true, title: true, coverImage: true } },
      },
    });

    res.status(200).json({
      success: true,
      data: {
        items: songs.map((s) => ({
          ...s,
          audioUrl: undefined,
          coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
          playCount: Number(s.playCount),
          downloadCount: Number(s.downloadCount),
          audioSize: s.audioSize ? Number(s.audioSize) : null,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getContinueListening
// ─────────────────────────────────────────────

export async function getContinueListening(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user!.id;
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit as string ?? '10', 10)));

    const history = await prisma.history.findMany({
      where: { userId, position: { gt: 0 } },
      orderBy: { playedAt: 'desc' },
      take: limit,
      include: {
        song: {
          include: {
            artist: { select: { id: true, name: true, image: true } },
            group: { select: { id: true, name: true, image: true } },
            album: { select: { id: true, title: true, coverImage: true } },
          },
        },
      },
    });

    const items = history.map((h) => ({
      historyId: h.id,
      position: h.position,
      playedAt: h.playedAt,
      song: {
        ...h.song,
        audioUrl: undefined,
        coverImage: h.song.coverImage ? getFileUrl(h.song.coverImage) : null,
        playCount: Number(h.song.playCount),
        downloadCount: Number(h.song.downloadCount),
        audioSize: h.song.audioSize ? Number(h.song.audioSize) : null,
      },
    }));

    res.status(200).json({ success: true, data: { items } });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updatePlaybackPosition
// ─────────────────────────────────────────────

export async function updatePlaybackPosition(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id: songId } = req.params;
    const userId = req.user!.id;
    const position = parseInt(req.body.position as string, 10);

    if (isNaN(position) || position < 0) {
      return next(new AppError('Position must be a non-negative integer (seconds)', 400));
    }

    const song = await prisma.song.findUnique({ where: { id: songId }, select: { id: true } });
    if (!song) return next(new AppError('Song not found', 404));

    // Find most recent history entry for this user+song
    const existingEntry = await prisma.history.findFirst({
      where: { userId, songId },
      orderBy: { playedAt: 'desc' },
    });

    let savedPosition: number;
    if (existingEntry) {
      const updated = await prisma.history.update({
        where: { id: existingEntry.id },
        data: { position, playedAt: new Date() },
      });
      savedPosition = updated.position;
    } else {
      const created = await prisma.history.create({
        data: { userId, songId, position, playedAt: new Date() },
      });
      savedPosition = created.position;
    }

    res.status(200).json({ success: true, data: { position: savedPosition } });
  } catch (error) {
    next(error);
  }
}
