'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Play, Shuffle, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { SongCard } from '@/components/ui/SongCard';
import { Button } from '@/components/ui/Button';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import { usePlayerStore } from '@/store/playerStore';
import type { Playlist, ApiResponse } from '@/types';

export default function PlaylistDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const playSong = usePlayerStore((s) => s.playSong);
  const qc = useQueryClient();

  const { data: playlist, isLoading } = useQuery({
    queryKey: ['playlist', id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ playlist: Playlist }>>(`/playlists/${id}`);
      return res.data.data.playlist;
    },
    enabled: !!id,
  });

  const removeMutation = useMutation({
    mutationFn: async (songId: string) => {
      await api.delete(`/playlists/${id}/songs/${songId}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['playlist', id] });
      toast.success('Song removed');
    },
  });

  if (isLoading) return <PageLoader />;
  if (!playlist) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500 dark:text-gray-400">Playlist not found</p>
    </div>
  );

  const songs = playlist.songs?.map((ps) => ps.song) ?? [];

  const handlePlayAll = () => {
    if (songs.length) playSong(songs[0], songs);
  };

  const handleShuffle = () => {
    if (!songs.length) return;
    const shuffled = [...songs].sort(() => Math.random() - 0.5);
    playSong(shuffled[0], shuffled);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-700 dark:text-gray-200" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-gray-900 dark:text-white truncate">{playlist.name}</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">{songs.length} songs</p>
          </div>
        </div>
      </div>

      <div className="px-4 py-4">
        {/* Controls */}
        {songs.length > 0 && (
          <div className="flex gap-3 mb-5">
            <Button
              className="flex-1"
              leftIcon={<Play className="w-4 h-4 fill-white" />}
              onClick={handlePlayAll}
            >
              Play All
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Shuffle className="w-4 h-4" />}
              onClick={handleShuffle}
            >
              Shuffle
            </Button>
          </div>
        )}

        {/* Songs */}
        {songs.length > 0 ? (
          <div className="space-y-1">
            {playlist.songs?.map((ps) => (
              <div key={ps.id} className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
                  <SongCard song={ps.song} compact queue={songs} />
                </div>
                <button
                  onClick={() => removeMutation.mutate(ps.songId)}
                  className="p-2 text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                  aria-label="Remove song"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🎵</p>
            <p className="text-gray-500 dark:text-gray-400">This playlist is empty</p>
          </div>
        )}
      </div>
    </div>
  );
}
