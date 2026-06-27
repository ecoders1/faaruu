import { Request, Response, NextFunction } from 'express';
import { ContentStatus } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../middleware/errorHandler';
import { getFileUrl } from '../middleware/upload';

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function paginationMeta(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

function clientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
    req.socket.remoteAddress ??
    'unknown'
  );
}

// ─────────────────────────────────────────────
// getAlbums
// ─────────────────────────────────────────────

export async function getAlbums(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;
    const { search, language, artistId, groupId, sort = 'desc' } = req.query as Record<string, string | undefined>;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = { status: ContentStatus.PUBLISHED };
    if (search) where.title = { contains: search, mode: 'insensitive' };
    if (language) where.language = language;
    if (artistId) where.artistId = artistId;
    if (groupId) where.groupId = groupId;

    const [total, items] = await Promise.all([
      prisma.album.count({ where }),
      prisma.album.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: sort === 'asc' ? 'asc' : 'desc' },
        include: {
          artist: { select: { id: true, name: true, image: true } },
          group: { select: { id: true, name: true, image: true } },
          _count: { select: { songs: true } },
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items: items.map((a) => ({
          ...a,
          coverImage: a.coverImage ? getFileUrl(a.coverImage) : null,
          artist: a.artist
            ? { ...a.artist, image: a.artist.image ? getFileUrl(a.artist.image) : null }
            : null,
          group: a.group
            ? { ...a.group, image: a.group.image ? getFileUrl(a.group.image) : null }
            : null,
        })),
        pagination: paginationMeta(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getAlbumById
// ─────────────────────────────────────────────

export async function getAlbumById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const album = await prisma.album.findUnique({
      where: { id },
      include: {
        artist: { select: { id: true, name: true, image: true, bio: true } },
        group: { select: { id: true, name: true, image: true } },
        songs: {
          where: { status: ContentStatus.PUBLISHED },
          orderBy: [{ trackNumber: 'asc' }, { uploadedAt: 'asc' }],
          select: {
            id: true,
            title: true,
            coverImage: true,
            duration: true,
            audioDuration: true,
            trackNumber: true,
            playCount: true,
            category: true,
            language: true,
          },
        },
        _count: { select: { songs: true } },
      },
    });

    if (!album) return next(new AppError('Album not found', 404));

    res.status(200).json({
      success: true,
      data: {
        album: {
          ...album,
          coverImage: album.coverImage ? getFileUrl(album.coverImage) : null,
          artist: album.artist
            ? { ...album.artist, image: album.artist.image ? getFileUrl(album.artist.image) : null }
            : null,
          group: album.group
            ? { ...album.group, image: album.group.image ? getFileUrl(album.group.image) : null }
            : null,
          songs: album.songs.map((s) => ({
            ...s,
            coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
            playCount: Number(s.playCount),
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// createAlbum
// ─────────────────────────────────────────────

export async function createAlbum(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { title, artistId, groupId, year, language, description } = req.body;
    const coverFile = req.file;

    const album = await prisma.album.create({
      data: {
        title,
        artistId: artistId ?? null,
        groupId: groupId ?? null,
        year: year ? parseInt(year, 10) : null,
        language: language ?? 'AFAAN_OROMO',
        description: description ?? null,
        coverImage: coverFile ? coverFile.path : null,
        status: ContentStatus.PUBLISHED,
      },
      include: {
        artist: { select: { id: true, name: true } },
        group: { select: { id: true, name: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'CREATE',
        target: 'album',
        targetId: album.id,
        details: { title },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(201).json({
      success: true,
      message: 'Album created successfully',
      data: {
        album: { ...album, coverImage: album.coverImage ? getFileUrl(album.coverImage) : null },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updateAlbum
// ─────────────────────────────────────────────

export async function updateAlbum(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const { title, artistId, groupId, year, language, description, status } = req.body;
    const coverFile = req.file;

    const existing = await prisma.album.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Album not found', 404));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (title !== undefined) data.title = title;
    if (artistId !== undefined) data.artistId = artistId || null;
    if (groupId !== undefined) data.groupId = groupId || null;
    if (year !== undefined) data.year = year ? parseInt(year, 10) : null;
    if (language !== undefined) data.language = language;
    if (description !== undefined) data.description = description;
    if (status !== undefined) data.status = status;
    if (coverFile) data.coverImage = coverFile.path;

    const album = await prisma.album.update({
      where: { id },
      data,
      include: {
        artist: { select: { id: true, name: true } },
        group: { select: { id: true, name: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'UPDATE',
        target: 'album',
        targetId: id,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({
      success: true,
      message: 'Album updated successfully',
      data: {
        album: { ...album, coverImage: album.coverImage ? getFileUrl(album.coverImage) : null },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// deleteAlbum
// ─────────────────────────────────────────────

export async function deleteAlbum(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const existing = await prisma.album.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Album not found', 404));

    await prisma.album.update({ where: { id }, data: { status: ContentStatus.ARCHIVED } });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'DELETE',
        target: 'album',
        targetId: id,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'Album archived successfully' });
  } catch (error) {
    next(error);
  }
}
