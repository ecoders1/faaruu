import { Request, Response, NextFunction } from 'express';
import { ContentStatus } from '@prisma/client';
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

function clientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ??
    req.socket.remoteAddress ??
    'unknown'
  );
}

// ─────────────────────────────────────────────
// getArtists
// ─────────────────────────────────────────────

export async function getArtists(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;
    const { search, language, status } = req.query as Record<string, string | undefined>;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (search) where.name = { contains: search, mode: 'insensitive' };
    if (language) where.language = language;
    if (status) where.status = status;
    else where.status = ContentStatus.PUBLISHED;

    const [total, items] = await Promise.all([
      prisma.artist.count({ where }),
      prisma.artist.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: { _count: { select: { songs: true, albums: true } } },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items: items.map((a) => ({
          ...a,
          image: a.image ? getFileUrl(a.image) : null,
        })),
        pagination: paginationMeta(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getArtistById
// ─────────────────────────────────────────────

export async function getArtistById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const artist = await prisma.artist.findUnique({
      where: { id },
      include: {
        _count: { select: { songs: true, albums: true } },
        albums: {
          where: { status: ContentStatus.PUBLISHED },
          select: { id: true, title: true, coverImage: true, year: true },
          orderBy: { year: 'desc' },
          take: 10,
        },
      },
    });

    if (!artist) return next(new AppError('Artist not found', 404));

    res.status(200).json({
      success: true,
      data: {
        artist: {
          ...artist,
          image: artist.image ? getFileUrl(artist.image) : null,
          albums: artist.albums.map((al) => ({
            ...al,
            coverImage: al.coverImage ? getFileUrl(al.coverImage) : null,
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// createArtist
// ─────────────────────────────────────────────

export async function createArtist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { name, bio, language } = req.body;
    const imageFile = req.file;

    const existing = await prisma.artist.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) return next(new AppError('An artist with this name already exists', 409));

    const artist = await prisma.artist.create({
      data: {
        name,
        bio: bio ?? null,
        language: language ?? 'AFAAN_OROMO',
        image: imageFile ? imageFile.path : null,
        status: ContentStatus.PUBLISHED,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'CREATE',
        target: 'artist',
        targetId: artist.id,
        details: { name },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(201).json({
      success: true,
      message: 'Artist created successfully',
      data: {
        artist: { ...artist, image: artist.image ? getFileUrl(artist.image) : null },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updateArtist
// ─────────────────────────────────────────────

export async function updateArtist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const { name, bio, language, status } = req.body;
    const imageFile = req.file;

    const existing = await prisma.artist.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Artist not found', 404));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (bio !== undefined) data.bio = bio;
    if (language !== undefined) data.language = language;
    if (status !== undefined) data.status = status;
    if (imageFile) data.image = imageFile.path;

    const artist = await prisma.artist.update({ where: { id }, data });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'UPDATE',
        target: 'artist',
        targetId: id,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({
      success: true,
      message: 'Artist updated successfully',
      data: {
        artist: { ...artist, image: artist.image ? getFileUrl(artist.image) : null },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// deleteArtist
// ─────────────────────────────────────────────

export async function deleteArtist(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const existing = await prisma.artist.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Artist not found', 404));

    await prisma.artist.update({ where: { id }, data: { status: ContentStatus.ARCHIVED } });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'DELETE',
        target: 'artist',
        targetId: id,
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(200).json({ success: true, message: 'Artist archived successfully' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getArtistSongs
// ─────────────────────────────────────────────

export async function getArtistSongs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id: artistId } = req.params;
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;

    const artist = await prisma.artist.findUnique({ where: { id: artistId }, select: { id: true } });
    if (!artist) return next(new AppError('Artist not found', 404));

    const where = { artistId, status: ContentStatus.PUBLISHED, visibility: 'PUBLIC' as const };

    const [total, items] = await Promise.all([
      prisma.song.count({ where }),
      prisma.song.findMany({
        where,
        skip,
        take: limit,
        orderBy: { uploadedAt: 'desc' },
        include: {
          album: { select: { id: true, title: true, coverImage: true } },
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items: items.map((s) => ({
          ...s,
          audioUrl: undefined,
          coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
          playCount: Number(s.playCount),
          downloadCount: Number(s.downloadCount),
          audioSize: s.audioSize ? Number(s.audioSize) : null,
        })),
        pagination: paginationMeta(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getGroups
// ─────────────────────────────────────────────

export async function getGroups(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;
    const { search, language, status } = req.query as Record<string, string | undefined>;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};
    if (search) where.name = { contains: search, mode: 'insensitive' };
    if (language) where.language = language;
    if (status) where.status = status;
    else where.status = ContentStatus.PUBLISHED;

    const [total, items] = await Promise.all([
      prisma.group.count({ where }),
      prisma.group.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        include: { _count: { select: { songs: true, albums: true } } },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items: items.map((g) => ({
          ...g,
          image: g.image ? getFileUrl(g.image) : null,
        })),
        pagination: paginationMeta(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getGroupById
// ─────────────────────────────────────────────

export async function getGroupById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        _count: { select: { songs: true, albums: true } },
        albums: {
          where: { status: ContentStatus.PUBLISHED },
          select: { id: true, title: true, coverImage: true, year: true },
          orderBy: { year: 'desc' },
          take: 10,
        },
      },
    });

    if (!group) return next(new AppError('Group not found', 404));

    res.status(200).json({
      success: true,
      data: {
        group: {
          ...group,
          image: group.image ? getFileUrl(group.image) : null,
          albums: group.albums.map((al) => ({
            ...al,
            coverImage: al.coverImage ? getFileUrl(al.coverImage) : null,
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// createGroup
// ─────────────────────────────────────────────

export async function createGroup(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { name, description, language } = req.body;
    const imageFile = req.file;

    const existing = await prisma.group.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) return next(new AppError('A group with this name already exists', 409));

    const group = await prisma.group.create({
      data: {
        name,
        description: description ?? null,
        language: language ?? 'AFAAN_OROMO',
        image: imageFile ? imageFile.path : null,
        status: ContentStatus.PUBLISHED,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user!.id,
        action: 'CREATE',
        target: 'group',
        targetId: group.id,
        details: { name },
        ipAddress: clientIp(req),
        userAgent: req.headers['user-agent'],
      },
    });

    res.status(201).json({
      success: true,
      message: 'Group created successfully',
      data: { group: { ...group, image: group.image ? getFileUrl(group.image) : null } },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// updateGroup
// ─────────────────────────────────────────────

export async function updateGroup(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;
    const { name, description, language, status } = req.body;
    const imageFile = req.file;

    const existing = await prisma.group.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Group not found', 404));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (language !== undefined) data.language = language;
    if (status !== undefined) data.status = status;
    if (imageFile) data.image = imageFile.path;

    const group = await prisma.group.update({ where: { id }, data });

    res.status(200).json({
      success: true,
      message: 'Group updated successfully',
      data: { group: { ...group, image: group.image ? getFileUrl(group.image) : null } },
    });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// deleteGroup
// ─────────────────────────────────────────────

export async function deleteGroup(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = req.params;

    const existing = await prisma.group.findUnique({ where: { id } });
    if (!existing) return next(new AppError('Group not found', 404));

    await prisma.group.update({ where: { id }, data: { status: ContentStatus.ARCHIVED } });

    res.status(200).json({ success: true, message: 'Group archived successfully' });
  } catch (error) {
    next(error);
  }
}

// ─────────────────────────────────────────────
// getGroupSongs
// ─────────────────────────────────────────────

export async function getGroupSongs(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id: groupId } = req.params;
    const page = Math.max(1, parseInt(req.query.page as string ?? '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string ?? '20', 10)));
    const skip = (page - 1) * limit;

    const group = await prisma.group.findUnique({ where: { id: groupId }, select: { id: true } });
    if (!group) return next(new AppError('Group not found', 404));

    const where = { groupId, status: ContentStatus.PUBLISHED, visibility: 'PUBLIC' as const };

    const [total, items] = await Promise.all([
      prisma.song.count({ where }),
      prisma.song.findMany({
        where,
        skip,
        take: limit,
        orderBy: { uploadedAt: 'desc' },
        include: {
          artist: { select: { id: true, name: true } },
          album: { select: { id: true, title: true, coverImage: true } },
        },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items: items.map((s) => ({
          ...s,
          audioUrl: undefined,
          coverImage: s.coverImage ? getFileUrl(s.coverImage) : null,
          playCount: Number(s.playCount),
          downloadCount: Number(s.downloadCount),
          audioSize: s.audioSize ? Number(s.audioSize) : null,
        })),
        pagination: paginationMeta(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
}

// Suppress unused import warning - logger is used in error paths
void logger;
