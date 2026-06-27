'use client';
import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, X, Mic2, Disc3, Music } from 'lucide-react';
import { api } from '@/lib/api';
import { SongCard } from '@/components/ui/SongCard';
import { ArtistCard } from '@/components/ui/ArtistCard';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { debounce } from '@/lib/utils';
import type { Song, Artist, Group, ApiResponse } from '@/types';

type Tab = 'songs' | 'artists' | 'groups';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('songs');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const updateDebounced = useCallback(
    debounce((v: string) => setDebouncedQuery(v), 350),
    [],
  );

  const handleChange = (v: string) => {
    setQuery(v);
    updateDebounced(v);
  };

  const { data: songs, isFetching: fetchingSongs } = useQuery({
    queryKey: ['search', 'songs', debouncedQuery],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(
        `/songs?search=${encodeURIComponent(debouncedQuery)}&limit=30`,
      );
      return res.data.data.items;
    },
    enabled: debouncedQuery.length >= 2,
  });

  const { data: artists } = useQuery({
    queryKey: ['search', 'artists', debouncedQuery],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Artist[] }>>(
        `/artists?search=${encodeURIComponent(debouncedQuery)}&limit=20`,
      );
      return res.data.data.items;
    },
    enabled: debouncedQuery.length >= 2,
  });

  const { data: groups } = useQuery({
    queryKey: ['search', 'groups', debouncedQuery],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Group[] }>>(
        `/artists/groups?search=${encodeURIComponent(debouncedQuery)}&limit=20`,
      );
      return res.data.data.items;
    },
    enabled: debouncedQuery.length >= 2,
  });

  const tabs: { key: Tab; label: string; icon: React.ReactNode; count: number }[] = [
    { key: 'songs', label: 'Songs', icon: <Music className="w-3.5 h-3.5" />, count: songs?.length ?? 0 },
    { key: 'artists', label: 'Artists', icon: <Mic2 className="w-3.5 h-3.5" />, count: artists?.length ?? 0 },
    { key: 'groups', label: 'Groups', icon: <Disc3 className="w-3.5 h-3.5" />, count: groups?.length ?? 0 },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Search header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-4 py-3">
        <h1 className="text-lg font-bold text-gray-900 dark:text-white mb-3">Search</h1>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Songs, artists, groups…"
            className="input-field pl-10 pr-10"
            autoFocus
          />
          {query && (
            <button
              onClick={() => handleChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tabs */}
        {debouncedQuery.length >= 2 && (
          <div className="flex gap-2 mt-3">
            {tabs.map(({ key, label, icon, count }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  activeTab === key
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                }`}
              >
                {icon}
                {label}
                {count > 0 && <span className="opacity-70">({count})</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 py-4">
        {/* Empty / placeholder */}
        {debouncedQuery.length < 2 && (
          <div className="text-center py-20">
            <Search className="w-12 h-12 text-gray-200 dark:text-gray-700 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-400">Type to search songs, artists or groups</p>
          </div>
        )}

        {/* Loading */}
        {fetchingSongs && debouncedQuery.length >= 2 && (
          <div className="py-10 flex justify-center">
            <LoadingSpinner label="Searching…" />
          </div>
        )}

        {/* Results */}
        {!fetchingSongs && debouncedQuery.length >= 2 && (
          <>
            {activeTab === 'songs' && (
              <>
                {songs && songs.length > 0 ? (
                  <div className="space-y-1">
                    {songs.map((s) => (
                      <SongCard key={s.id} song={s} compact queue={songs} />
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 dark:text-gray-400 py-12">
                    No songs found for &ldquo;{debouncedQuery}&rdquo;
                  </p>
                )}
              </>
            )}

            {activeTab === 'artists' && (
              <>
                {artists && artists.length > 0 ? (
                  <div className="grid grid-cols-3 gap-4">
                    {artists.map((a) => (
                      <ArtistCard key={a.id} artist={a} type="artist" />
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 dark:text-gray-400 py-12">
                    No artists found
                  </p>
                )}
              </>
            )}

            {activeTab === 'groups' && (
              <>
                {groups && groups.length > 0 ? (
                  <div className="grid grid-cols-3 gap-4">
                    {groups.map((g) => (
                      <ArtistCard key={g.id} artist={g} type="group" />
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 dark:text-gray-400 py-12">
                    No groups found
                  </p>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
