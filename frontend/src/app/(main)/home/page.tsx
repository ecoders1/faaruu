'use client';
import { useQuery } from '@tanstack/react-query';
import { Bell, Search } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { SongCard } from '@/components/ui/SongCard';
import { ArtistCard } from '@/components/ui/ArtistCard';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import type { Song, Artist, ApiResponse } from '@/types';

function useSongs(endpoint: string, limit = 10) {
  return useQuery({
    queryKey: ['songs', endpoint, limit],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(
        `/songs/${endpoint}?limit=${limit}`,
      );
      return res.data.data.items;
    },
    staleTime: 1000 * 60 * 5,
  });
}

function useArtists(limit = 8) {
  return useQuery({
    queryKey: ['artists', 'home', limit],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Artist[] }>>(
        `/artists?limit=${limit}`,
      );
      return res.data.data.items;
    },
    staleTime: 1000 * 60 * 10,
  });
}

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  const { data: popular, isLoading: loadingPopular } = useSongs('popular');
  const { data: recent } = useSongs('recently-added');
  const { data: artists } = useArtists();

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  if (loadingPopular && !popular) return <PageLoader />;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">{greeting()}</p>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">
              {user?.fullName?.split(' ')[0] ?? 'Welcome'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/search"
              className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </Link>
            <Link
              href="/notifications"
              className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </div>

      <div className="px-4 py-5 space-y-8">
        {/* Popular Songs */}
        {popular && popular.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="section-title">Popular Songs</h2>
              <Link href="/library?tab=songs" className="text-sm text-primary-600 dark:text-primary-400 font-medium">
                See all
              </Link>
            </div>
            <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-2">
              {popular.map((song) => (
                <SongCard key={song.id} song={song} queue={popular} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Added */}
        {recent && recent.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="section-title">Recently Added</h2>
              <Link href="/library?tab=songs&sort=recent" className="text-sm text-primary-600 dark:text-primary-400 font-medium">
                See all
              </Link>
            </div>
            <div className="space-y-1">
              {recent.slice(0, 6).map((song) => (
                <SongCard key={song.id} song={song} compact queue={recent} />
              ))}
            </div>
          </section>
        )}

        {/* Artists */}
        {artists && artists.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="section-title">Artists</h2>
              <Link href="/library?tab=artists" className="text-sm text-primary-600 dark:text-primary-400 font-medium">
                See all
              </Link>
            </div>
            <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-2">
              {artists.map((artist) => (
                <ArtistCard key={artist.id} artist={artist} type="artist" />
              ))}
            </div>
          </section>
        )}

        {/* Empty state */}
        {!loadingPopular && !popular?.length && !recent?.length && (
          <div className="text-center py-16">
            <p className="text-4xl mb-3">🎵</p>
            <p className="text-gray-500 dark:text-gray-400">No songs yet. Check back soon!</p>
          </div>
        )}
      </div>
    </div>
  );
}
