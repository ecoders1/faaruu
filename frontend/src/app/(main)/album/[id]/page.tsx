'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { ArrowLeft, Play, Shuffle } from 'lucide-react';
import { api } from '@/lib/api';
import { SongCard } from '@/components/ui/SongCard';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import { getImageUrl } from '@/lib/utils';
import { usePlayerStore } from '@/store/playerStore';
import type { Album, Song, ApiResponse } from '@/types';
import Link from 'next/link';

export default function AlbumPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const playSong = usePlayerStore((s) => s.playSong);

  const { data: album, isLoading } = useQuery({
    queryKey: ['album', id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ album: Album & { songs: Song[] } }>>(`/albums/${id}`);
      return res.data.data.album;
    },
    enabled: !!id,
  });

  if (isLoading) return <PageLoader />;
  if (!album) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500 dark:text-gray-400">Album not found</p>
    </div>
  );

  const songs: Song[] = (album as Album & { songs: Song[] }).songs ?? [];
  const cover = getImageUrl(album.coverImage);
  const artistOrGroup = album.artist ?? album.group;
  const artistHref = album.artistId
    ? `/artist/${album.artistId}`
    : album.groupId
      ? `/group/${album.groupId}`
      : null;

  const handleShuffle = () => {
    if (!songs.length) return;
    const shuffled = [...songs].sort(() => Math.random() - 0.5);
    playSong(shuffled[0], shuffled);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Hero */}
      <div className="relative">
        <div className="h-64 bg-gradient-to-b from-secondary-900 to-apostolic-dark">
          {cover && (
            <Image src={cover} alt={album.title} fill className="object-cover opacity-30" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-apostolic-dark/90" />
        </div>
        <button
          onClick={() => router.back()}
          className="absolute top-4 left-4 w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        {/* Album art positioned at bottom of hero */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-4 flex items-end gap-4">
          <div className="w-28 h-28 rounded-2xl overflow-hidden shadow-2xl flex-shrink-0 ring-2 ring-white/20">
            {cover ? (
              <Image src={cover} alt={album.title} width={112} height={112} className="object-cover w-full h-full" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-secondary-500 to-secondary-800 flex items-center justify-center">
                <span className="text-4xl">💿</span>
              </div>
            )}
          </div>
          <div className="pb-1 min-w-0">
            <h1 className="text-xl font-bold text-white leading-tight truncate">{album.title}</h1>
            {artistOrGroup && artistHref && (
              <Link href={artistHref} className="text-primary-400 text-sm font-medium hover:underline">
                {artistOrGroup.name}
              </Link>
            )}
            {album.year && <p className="text-gray-400 text-xs mt-0.5">{album.year}</p>}
            <p className="text-gray-400 text-xs">{songs.length} songs</p>
          </div>
        </div>
      </div>

      <div className="px-4 pt-6 pb-5">
        {/* Controls */}
        {songs.length > 0 && (
          <div className="flex gap-3 mb-5">
            <button
              onClick={() => playSong(songs[0], songs)}
              className="flex-1 flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-full font-semibold text-sm transition-colors active:scale-95"
            >
              <Play className="w-4 h-4 fill-white" /> Play All
            </button>
            <button
              onClick={handleShuffle}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 rounded-full font-semibold text-sm transition-colors"
            >
              <Shuffle className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Song list */}
        {songs.length > 0 ? (
          <div className="space-y-1">
            {songs.map((s) => (
              <SongCard key={s.id} song={s} compact queue={songs} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">No songs in this album</p>
          </div>
        )}
      </div>
    </div>
  );
}
