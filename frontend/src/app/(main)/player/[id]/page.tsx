'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import {
  ArrowLeft, Play, Pause, SkipBack, SkipForward, Repeat, Repeat1,
  Shuffle, Volume2, VolumeX, Heart, Download, ListMusic, ChevronDown,
} from 'lucide-react';
import { api } from '@/lib/api';
import { usePlayer } from '@/hooks/usePlayer';
import { useToggleFavorite } from '@/hooks/useSongs';
import { useOfflineStore, saveAudioBlob } from '@/store/offlineStore';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import { cn, formatDuration, getImageUrl } from '@/lib/utils';
import type { Song, ApiResponse } from '@/types';
import toast from 'react-hot-toast';
import { useState } from 'react';

export default function PlayerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [showLyrics, setShowLyrics] = useState(false);
  const {
    currentSong, isPlaying, currentTime, duration, volume, isMuted,
    isShuffle, repeatMode, playbackSpeed,
    resume, pause, next, prev, seek, setVolume, toggleMute,
    toggleShuffle, toggleRepeat, setSpeed, playSong,
  } = usePlayer();
  const { mutate: toggleFav } = useToggleFavorite();
  const isDownloaded = useOfflineStore((s) => s.isDownloaded(id));
  const addDownloading = useOfflineStore((s) => s.addDownloading);
  const removeDownloading = useOfflineStore((s) => s.removeDownloading);
  const isDownloading = useOfflineStore((s) => s.isDownloading(id));
  const addDownload = useOfflineStore((s) => s.addDownload);

  const { data: song, isLoading } = useQuery({
    queryKey: ['song', id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ song: Song }>>(`/songs/${id}`);
      const data = res.data.data.song;
      // Auto-play if not already playing this song
      if (currentSong?.id !== data.id) {
        playSong(data, [data]);
      }
      return data;
    },
    enabled: !!id,
    staleTime: Infinity,
  });

  const handleDownload = async () => {
    if (!song || isDownloaded || isDownloading) return;
    addDownloading(song.id);
    try {
      const url = `${process.env.NEXT_PUBLIC_API_URL}/songs/${song.id}/download`;
      const token = typeof window !== 'undefined'
        ? (() => { try { return JSON.parse(localStorage.getItem('auth-storage') || '{}')?.state?.accessToken; } catch { return null; } })()
        : null;
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      await saveAudioBlob(song.id, blob);
      addDownload(song);
      toast.success('Saved for offline');
    } catch {
      toast.error('Download failed');
    } finally {
      removeDownloading(song.id);
    }
  };

  if (isLoading && !currentSong) return <PageLoader />;

  const display = currentSong?.id === id ? currentSong : song;
  if (!display) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const cover = getImageUrl(display.coverImage);

  return (
    <div className="min-h-screen bg-gradient-to-b from-apostolic-dark via-gray-900 to-apostolic-dark flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 pt-safe pt-4 pb-2">
        <button
          onClick={() => router.back()}
          className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-sm"
        >
          <ChevronDown className="w-5 h-5 text-white" />
        </button>
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Now Playing</p>
        <button
          onClick={() => setShowLyrics((v) => !v)}
          className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-sm"
        >
          <ListMusic className="w-4 h-4 text-white" />
        </button>
      </div>

      {!showLyrics ? (
        <>
          {/* Cover art */}
          <div className="flex-1 flex items-center justify-center px-8 py-6">
            <div className="w-full max-w-xs aspect-square rounded-3xl overflow-hidden shadow-2xl shadow-black/60 ring-1 ring-white/10">
              {cover ? (
                <Image src={cover} alt={display.title} width={400} height={400} className="object-cover w-full h-full" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-primary-600 to-primary-900 flex items-center justify-center">
                  <span className="text-8xl select-none">🎵</span>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        // Lyrics panel
        <div className="flex-1 px-6 py-4 overflow-y-auto">
          <h3 className="text-white font-bold text-lg mb-4">Lyrics</h3>
          {display.lyrics && display.lyrics.length > 0 ? (
            display.lyrics.map((l) => (
              <div key={l.id} className="mb-6">
                <p className="text-xs text-primary-400 uppercase tracking-wide mb-2">{l.language}</p>
                <p className="text-gray-200 text-sm leading-7 whitespace-pre-wrap no-select">{l.content}</p>
              </div>
            ))
          ) : (
            <p className="text-gray-500 text-sm">No lyrics available</p>
          )}
        </div>
      )}

      {/* Info + actions */}
      <div className="px-6 pb-4">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-white truncate">{display.title}</h2>
            <p className="text-gray-400 text-sm mt-0.5 truncate">
              {display.artist?.name ?? display.group?.name ?? 'Unknown Artist'}
            </p>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0 ml-2">
            <button
              onClick={() => toggleFav(display.id)}
              className="w-10 h-10 rounded-full flex items-center justify-center transition-colors"
            >
              <Heart className={cn('w-5 h-5', display.isFavorite ? 'fill-red-500 text-red-500' : 'text-gray-400')} />
            </button>
            <button
              onClick={handleDownload}
              className="w-10 h-10 rounded-full flex items-center justify-center transition-colors"
              disabled={isDownloaded || isDownloading}
            >
              <Download className={cn('w-5 h-5', isDownloaded ? 'text-primary-400' : 'text-gray-400')} />
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mb-2">
          <input
            type="range"
            min={0}
            max={duration || 1}
            value={currentTime}
            onChange={(e) => seek(Number(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none bg-white/20 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white cursor-pointer"
            style={{
              background: `linear-gradient(to right, #22c55e ${progress}%, rgba(255,255,255,0.2) ${progress}%)`,
            }}
          />
          <div className="flex justify-between mt-1">
            <span className="text-xs text-gray-400">{formatDuration(currentTime)}</span>
            <span className="text-xs text-gray-400">{formatDuration(duration)}</span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between mb-5">
          <button
            onClick={() => toggleShuffle()}
            className={cn('w-10 h-10 rounded-full flex items-center justify-center transition-colors', isShuffle ? 'text-primary-400' : 'text-gray-500')}
          >
            <Shuffle className="w-5 h-5" />
          </button>
          <button
            onClick={() => prev()}
            className="w-12 h-12 rounded-full flex items-center justify-center text-white hover:scale-110 transition-transform"
          >
            <SkipBack className="w-6 h-6 fill-white" />
          </button>
          <button
            onClick={() => (isPlaying ? pause() : resume())}
            className="w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-transform"
          >
            {isPlaying
              ? <Pause className="w-7 h-7 text-gray-900 fill-gray-900" />
              : <Play className="w-7 h-7 text-gray-900 fill-gray-900 ml-1" />
            }
          </button>
          <button
            onClick={() => next()}
            className="w-12 h-12 rounded-full flex items-center justify-center text-white hover:scale-110 transition-transform"
          >
            <SkipForward className="w-6 h-6 fill-white" />
          </button>
          <button
            onClick={() => toggleRepeat()}
            className={cn('w-10 h-10 rounded-full flex items-center justify-center transition-colors', repeatMode !== 'none' ? 'text-primary-400' : 'text-gray-500')}
          >
            {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
          </button>
        </div>

        {/* Volume + speed */}
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => toggleMute()} className="text-gray-400 flex-shrink-0">
            {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="flex-1 h-1 rounded-full appearance-none bg-white/20 cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-center gap-2">
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={cn(
                'px-2 py-1 rounded-md text-xs font-semibold transition-colors',
                playbackSpeed === s
                  ? 'bg-primary-600 text-white'
                  : 'text-gray-500 hover:text-gray-300',
              )}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
