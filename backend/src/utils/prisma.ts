import { PrismaClient } from '@prisma/client';
import { logger } from './logger';

// Prevent multiple PrismaClient instances in development (hot-reload)
declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

const prismaClientSingleton = (): PrismaClient => {
  return new PrismaClient({
    log: [
      { emit: 'event', level: 'query' },
      { emit: 'event', level: 'warn' },
      { emit: 'event', level: 'error' },
    ],
  });
};

export const prisma: PrismaClient =
  globalThis.__prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__prisma = prisma;
}

// Log slow queries in development
if (process.env.NODE_ENV === 'development') {
  // @ts-expect-error – prisma.$on typing requires specific event name
  prisma.$on('query', (e: { query: string; duration: number }) => {
    if (e.duration > 500) {
      logger.warn(`Slow query (${e.duration}ms): ${e.query}`);
    }
  });
}

// @ts-expect-error – prisma.$on typing
prisma.$on('warn', (e: { message: string }) => {
  logger.warn('Prisma warning:', e.message);
});

// @ts-expect-error – prisma.$on typing
prisma.$on('error', (e: { message: string }) => {
  logger.error('Prisma error:', e.message);
});
