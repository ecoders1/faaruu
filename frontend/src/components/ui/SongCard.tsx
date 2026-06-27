'use client';
import Image from 'next/image';
import { Play, Download, Heart, WifiOff } from 'lucide-react';
import { cn, getImageUrl, formatDuration, truncate } from '@/lib/utils';
import { useOfflineStore } from '@/store/offlineStore';
import { usePlayerStore } from '@/store/playerStore';
import type { Song } from '@/types';

interface SongCardProps {
  song: Song;
  compact?: boolean;
  queue?: Song[];
  showArtist?: boolean;
  className?: string;
  onFavorite?: (id: string) => void;
  isFavorited?: boolean;
}

export function SongCard({
  song,
  compact = false,
  queue,
  showArtist = true,
  className,
  onFavorite,
  isFavorited,
}: SongCardProps) {
  const playSong = usePlayerStore((s) => s.playSong);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isDownloaded = useOfflineStore((s) => s.isDownloaded(song.id));

  const isActive = currentSong?.id === song.id;
  const coverSrc = getImageUrl(song.coverImage);

  const handlePlay = () => {
    playSong(song, queue || [song]);
  };

  if (compact) {
    return (
      <div
        className={cn(
          'song-row group',
          isActive && 'bg-primary-50 dark:bg-primary-900/20',
          className,
        )}
        onClick={handlePlay}
      >
        {/* Cover */}
        <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0 relative">
          {coverSrc ? (
            <Image src={coverSrc} alt={song.title} fill className="object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
              <span className="text-white text-lg">♪</span>
            </div>
          )}
          {isActive && isPlaying && (
            <div className="absolute inset-0 bg-primary-600/30 flex items-center justify-center">
              <div className="flex gap-0.5 items-end h-5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="w-1 bg-white rounded-full animate-bounce"
                    style={{ height: `${8 + i * 4}px`, animationDelay: `${i * 0.1}s` }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <p className={cn('text-sm font-semibold truncate', isActive ? 'text-primary-600 dark:text-primary-400' : 'text-gray-900 dark:text-white')}>
            {song.trackNumber ? `${song.trackNumber}. ` : ''}{truncate(song.title, 30)}
          </p>
          {showArtist && (
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
              {song.artist?.name || song.group?.name || 'Unknown Artist'}
            </p>
          )}
        </div>

        {/* Badges + duration */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {isDownloaded && <WifiOff className="w-3.5 h-3.5 text-primary-500" aria-label="Available offline" />}
          {song.audioDuration || song.duration ? (
            <span className="text-xs text-gray-400">
              {formatDuration(song.audioDuration || song.duration)}
            </span>
          ) : null}
          {onFavorite && (
            <button
              onClick={(e) => { e.stopPropagation(); onFavorite(song.id); }}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1"
            >
              <Heart
                className={cn('w-4 h-4', isFavorited ? 'fill-red-500 text-red-500' : 'text-gray-400')}
              />
            </button>
          )}
        </div>
      </div>
    );
  }

  // Card (vertical)
  return (
    <div
      className={cn(
        'group flex-shrink-0 w-36 cursor-pointer',
        className,
      )}
      onClick={handlePlay}
    >
      <div className="relative w-36 h-36 rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 mb-2 shadow-md">
        {coverSrc ? (
          <Image src={coverSrc} alt={song.title} fill className="object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
            <span className="text-4xl">♪</span>
          </div>
        )}
        {/* Play overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-all flex items-center justify-center">
          <div className="opacity-0 group-hover:opacity-100 transition-opacity w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow-lg">
            <Play className="w-5 h-5 text-gray-900 fill-gray-900 ml-0.5" />
          </div>
        </div>
        {isDownloaded && (
          <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary-500 flex items-center justify-center">
            <Download className="w-3 h-3 text-white" />
          </div>
        )}
        {isActive && isPlaying && (
          <div className="absolute bottom-2 left-2 flex gap-0.5 items-end h-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-1 bg-primary-400 rounded-full animate-bounce"
                style={{ height: `${5 + i * 3}px`, animationDelay: `${i * 0.1}s` }}
              />
            ))}
          </div>
        )}
      </div>
      <p className={cn('text-sm font-semibold truncate', isActive ? 'text-primary-600 dark:text-primary-400' : 'text-gray-900 dark:text-white')}>
        {truncate(song.title, 16)}
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
        {song.artist?.name || song.group?.name || 'Unknown'}
      </p>
    </div>
  );
}
