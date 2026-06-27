'use client';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Music } from 'lucide-react';
import { cn, getImageUrl, truncate } from '@/lib/utils';
import type { Artist, Group } from '@/types';

interface ArtistCardProps {
  artist: Artist | Group;
  type?: 'artist' | 'group';
  className?: string;
}

export function ArtistCard({ artist, type = 'artist', className }: ArtistCardProps) {
  const router = useRouter();
  const imgSrc = getImageUrl(artist.image);
  const href = type === 'group' ? `/group/${artist.id}` : `/artist/${artist.id}`;
  const songCount = artist._count?.songs ?? 0;

  return (
    <div
      className={cn('group flex-shrink-0 w-32 cursor-pointer text-center', className)}
      onClick={() => router.push(href)}
    >
      {/* Avatar */}
      <div className="relative w-32 h-32 rounded-full overflow-hidden bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-800 mx-auto mb-2 shadow-md ring-2 ring-transparent group-hover:ring-primary-400 transition-all">
        {imgSrc ? (
          <Image src={imgSrc} alt={artist.name} fill className="object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-4xl font-bold text-gray-400 dark:text-gray-500">
              {artist.name[0].toUpperCase()}
            </span>
          </div>
        )}
      </div>

      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
        {truncate(artist.name, 14)}
      </p>
      {songCount > 0 && (
        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center justify-center gap-1 mt-0.5">
          <Music className="w-3 h-3" /> {songCount}
        </p>
      )}
    </div>
  );
}
