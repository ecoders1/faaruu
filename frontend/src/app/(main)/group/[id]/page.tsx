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
import type { Group, Song, ApiResponse } from '@/types';

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const playSong = usePlayerStore((s) => s.playSong);

  const { data: group, isLoading } = useQuery({
    queryKey: ['group', id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ group: Group }>>(`/artists/groups/${id}`);
      return res.data.data.group;
    },
    enabled: !!id,
  });

  const { data: songs } = useQuery({
    queryKey: ['group-songs', id],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(`/artists/groups/${id}/songs?limit=50`);
      return res.data.data.items;
    },
    enabled: !!id,
  });

  if (isLoading) return <PageLoader />;
  if (!group) return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-gray-500 dark:text-gray-400">Group not found</p>
    </div>
  );

  const cover = getImageUrl(group.image);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Hero */}
      <div className="relative h-64 bg-gradient-to-b from-secondary-800 to-apostolic-dark">
        {cover && (
          <Image src={cover} alt={group.name} fill className="object-cover opacity-40" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-apostolic-dark/80" />
        <button
          onClick={() => router.back()}
          className="absolute top-4 left-4 w-10 h-10 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="absolute bottom-4 left-4 right-4">
          <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Group</p>
          <h1 className="text-2xl font-bold text-white">{group.name}</h1>
          <p className="text-gray-300 text-sm mt-0.5">
            {group._count?.songs ?? 0} songs · {group._count?.albums ?? 0} albums
          </p>
        </div>
      </div>

      <div className="px-4 py-5">
        {group.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-5">
            {group.description}
          </p>
        )}

        {songs && songs.length > 0 && (
          <button
            onClick={() => playSong(songs[0], songs)}
            className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-5 py-2.5 rounded-full font-semibold text-sm mb-6 transition-colors active:scale-95"
          >
            <Play className="w-4 h-4 fill-white" /> Play All
          </button>
        )}

        {songs && songs.length > 0 ? (
          <section>
            <h2 className="section-title mb-3">Songs</h2>
            <div className="space-y-1">
              {songs.map((s) => (
                <SongCard key={s.id} song={s} compact queue={songs} />
              ))}
            </div>
          </section>
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">No songs available</p>
          </div>
        )}
      </div>
    </div>
  );
}
