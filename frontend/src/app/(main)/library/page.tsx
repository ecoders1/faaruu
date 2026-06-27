'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { SongCard } from '@/components/ui/SongCard';
import { ArtistCard } from '@/components/ui/ArtistCard';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import { useAuth } from '@/hooks/useAuth';
import type { Song, Artist, Group, Album, ApiResponse } from '@/types';
import Image from 'next/image';
import Link from 'next/link';
import { getImageUrl } from '@/lib/utils';

type Tab = 'songs' | 'artists' | 'groups' | 'albums';

export default function LibraryPage() {
  const [tab, setTab] = useState<Tab>('songs');
  const [search, setSearch] = useState('');
  const { isAuthenticated } = useAuth();

  const { data: songs, isLoading: loadingSongs } = useQuery({
    queryKey: ['library', 'songs', search],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(
        `/songs?limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      );
      return res.data.data.items;
    },
  });

  const { data: artists } = useQuery({
    queryKey: ['library', 'artists', search],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Artist[] }>>(
        `/artists?limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      );
      return res.data.data.items;
    },
  });

  const { data: groups } = useQuery({
    queryKey: ['library', 'groups', search],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Group[] }>>(
        `/artists/groups?limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      );
      return res.data.data.items;
    },
  });

  const { data: albums } = useQuery({
    queryKey: ['library', 'albums', search],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Album[] }>>(
        `/albums?limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      );
      return res.data.data.items;
    },
  });

  const tabs: { key: Tab; label: string }[] = [
    { key: 'songs', label: 'Songs' },
    { key: 'artists', label: 'Artists' },
    { key: 'groups', label: 'Groups' },
    { key: 'albums', label: 'Albums' },
  ];

  if (loadingSongs && tab === 'songs') return <PageLoader />;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800">
        <div className="px-4 pt-3">
          <h1 className="text-lg font-bold text-gray-900 dark:text-white mb-3">Library</h1>

          {/* Search */}
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search library…"
              className="input-field pl-10"
            />
          </div>

          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto hide-scrollbar pb-3">
            {tabs.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
                  tab === key
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="px-4 py-4">
        {tab === 'songs' && (
          <>
            {songs && songs.length > 0 ? (
              <div className="space-y-1">
                {songs.map((s) => (
                  <SongCard key={s.id} song={s} compact queue={songs} />
                ))}
              </div>
            ) : (
              <Empty label="No songs found" />
            )}
          </>
        )}

        {tab === 'artists' && (
          <>
            {artists && artists.length > 0 ? (
              <div className="grid grid-cols-3 gap-4">
                {artists.map((a) => (
                  <ArtistCard key={a.id} artist={a} type="artist" />
                ))}
              </div>
            ) : (
              <Empty label="No artists found" />
            )}
          </>
        )}

        {tab === 'groups' && (
          <>
            {groups && groups.length > 0 ? (
              <div className="grid grid-cols-3 gap-4">
                {groups.map((g) => (
                  <ArtistCard key={g.id} artist={g} type="group" />
                ))}
              </div>
            ) : (
              <Empty label="No groups found" />
            )}
          </>
        )}

        {tab === 'albums' && (
          <>
            {albums && albums.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {albums.map((a) => (
                  <AlbumCard key={a.id} album={a} />
                ))}
              </div>
            ) : (
              <Empty label="No albums found" />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function AlbumCard({ album }: { album: Album }) {
  const cover = getImageUrl(album.coverImage);
  return (
    <Link href={`/album/${album.id}`} className="group cursor-pointer">
      <div className="relative aspect-square rounded-2xl overflow-hidden bg-gray-100 dark:bg-gray-800 mb-2 shadow-sm">
        {cover ? (
          <Image src={cover} alt={album.title} fill className="object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-secondary-500 to-secondary-700 flex items-center justify-center">
            <span className="text-3xl">💿</span>
          </div>
        )}
      </div>
      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{album.title}</p>
      {(album.artist || album.group) && (
        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
          {album.artist?.name ?? album.group?.name}
        </p>
      )}
      {album.year && <p className="text-xs text-gray-400">{album.year}</p>}
    </Link>
  );
}

function Empty({ label }: { label: string }) {
  return (
    <div className="text-center py-16">
      <p className="text-4xl mb-3">🎵</p>
      <p className="text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}
