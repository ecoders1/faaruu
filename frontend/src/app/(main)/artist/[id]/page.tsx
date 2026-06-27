'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { ArrowLeft, Play } from 'lucide-react';
import { api } from '@/lib/api';
import { SongCard } from '@/components/ui/SongCard';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import { getImageUrl } from '@/lib/utils';
import { usePlayerStore } from '@/store/playerStore';
import type { Artist, Song, ApiResponse } from '@/types';

export default function ArtistPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const playSong = usePlayerStore((s) => s.playSong);

  const { data: artist, isLoading } = useQuery({
    queryKey: ['artist', id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ artist: Artist }>>(`/artists/${id}`);
      return res.data.data.artist;
    },
    enabled: !!id,
  });

  const { data: songs } = useQuery({
    queryKey: ['artist-songs', id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(`/artists/${id}/songs?limit=50`);
      return res.data.data.items;
    },
    enabled: !!id,
  });

  if (isLoading) return <PageLoader />;
  if (!artist) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500 dark:text-gray-400">Artist not found</p>
    </div>
  );

  const cover = getImageUrl(artist.image);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Hero */}
      <div className="relative h-64 bg-gradient-to-b from-primary-800 to-apostolic-dark">
        {cover && (
          <Image src={cover} alt={artist.name} fill className="object-cover opacity-40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-apostolic-dark/80" />
        <button
          onClick={() => router.back()}
          className="absolute top-4 left-4 w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="absolute bottom-4 left-4 right-4">
          <h1 className="text-2xl font-bold text-white">{artist.name}</h1>
          <p className="text-gray-300 text-sm mt-0.5">
            {artist._count?.songs ?? 0} songs · {artist._count?.albums ?? 0} albums
          </p>
        </div>
      </div>

      <div className="px-4 py-5">
        {/* Bio */}
        {artist.bio && (
          <section className="mb-5">
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{artist.bio}</p>
          </section>
        )}

        {/* Play button */}
        {songs && songs.length > 0 && (
          <button
            onClick={() => playSong(songs[0], songs)}
            className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-5 py-2.5 rounded-full font-semibold text-sm mb-6 transition-colors active:scale-95"
          >
            <Play className="w-4 h-4 fill-white" /> Play All
          </button>
        )}

        {/* Songs */}
        {songs && songs.length > 0 && (
          <section>
            <h2 className="section-title mb-3">Songs</h2>
            <div className="space-y-1">
              {songs.map((s) => (
                <SongCard key={s.id} song={s} compact queue={songs} />
              ))}
            </div>
          </section>
        )}

        {!songs?.length && (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">No songs available</p>
          </div>
        )}
      </div>
    </div>
  );
}
