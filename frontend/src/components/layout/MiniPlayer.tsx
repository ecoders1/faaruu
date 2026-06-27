'use client';
import { useRouter } from 'next/navigation';
import { Play, Pause, SkipForward, X } from 'lucide-react';
import Image from 'next/image';
import { usePlayerStore } from '@/store/playerStore';
import { cn, getImageUrl, formatDuration, truncate } from '@/lib/utils';

export function MiniPlayer() {
  const router = useRouter();
  const {
    currentSong,
    isPlaying,
    currentTime,
    duration,
    miniPlayerVisible,
    resume,
    pause,
    next,
    stop,
  } = usePlayerStore();

  if (!currentSong || !miniPlayerVisible) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const coverSrc = getImageUrl(currentSong.coverImage);

  return (
    <div className="fixed bottom-[64px] left-0 right-0 z-30 px-3 pb-1">
      <div
        className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl shadow-black/30 border border-gray-100 dark:border-gray-700 overflow-hidden cursor-pointer"
        onClick={() => router.push(`/player/${currentSong.id}`)}
      >
        {/* Progress bar */}
        <div className="absolute top-0 left-0 h-0.5 bg-primary-500 transition-all duration-300" style={{ width: `${progress}%` }} />

        <div className="flex items-center gap-3 p-3">
          {/* Cover */}
          <div className="w-11 h-11 rounded-xl overflow-hidden bg-gray-200 dark:bg-gray-700 flex-shrink-0">
            {coverSrc ? (
              <Image src={coverSrc} alt={currentSong.title} width={44} height={44} className="object-cover w-full h-full" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
                <span className="text-white text-xs font-bold">♪</span>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-white truncate leading-tight">
              {truncate(currentSong.title, 28)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
              {currentSong.artist?.name || currentSong.group?.name || 'Unknown Artist'}
              {duration > 0 && (
                <span className="ml-1.5 text-gray-400">
                  {formatDuration(currentTime)} / {formatDuration(duration)}
                </span>
              )}
            </p>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => (isPlaying ? pause() : resume())}
              className={cn(
                'w-9 h-9 rounded-full flex items-center justify-center transition-all',
                'bg-primary-600 hover:bg-primary-700 active:scale-90 text-white',
              )}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
            </button>
            <button
              onClick={() => next()}
              className="w-9 h-9 rounded-full flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all active:scale-90"
              aria-label="Next"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              onClick={() => stop()}
              className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
              aria-label="Close player"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
