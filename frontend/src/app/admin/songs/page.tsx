'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Pencil, Trash2, Upload, Check, X } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Button } from '@/components/ui/Button';
import type { Song } from '@/types';
import { cn } from '@/lib/utils';

const statusColors: Record<string, string> = {
  PUBLISHED: 'bg-green-500/20 text-green-300',
  DRAFT: 'bg-yellow-500/20 text-yellow-300',
  ARCHIVED: 'bg-gray-500/20 text-gray-400',
  PENDING_REVIEW: 'bg-blue-500/20 text-blue-300',
};

export default function AdminSongsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'songs', search, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search) params.set('search', search);
      const res = await api.get<{
        success: boolean;
        data: { items: Song[]; pagination: { totalPages: number; total: number } };
      }>(`/songs?${params}`);
      return res.data.data;
    },
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.put(`/songs/${id}`, { status: 'PUBLISHED' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'songs'] }); toast.success('Song published'); },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/songs/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'songs'] }); toast.success('Song archived'); },
  });

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Songs</h1>
          {data && <p className="text-gray-400 text-sm mt-1">{data.pagination.total} total songs</p>}
        </div>
        <Link
          href="/admin/songs/upload"
          className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-colors"
        >
          <Upload className="w-4 h-4" /> Upload Song
        </Link>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search songs…"
          className="w-full bg-gray-900 border border-gray-700 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div>
      ) : (
        <>
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left py-3 px-4 text-gray-400 font-medium">Title</th>
                  <th className="text-left py-3 px-4 text-gray-400 font-medium hidden md:table-cell">Artist</th>
                  <th className="text-left py-3 px-4 text-gray-400 font-medium">Status</th>
                  <th className="text-left py-3 px-4 text-gray-400 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((s) => (
                  <tr key={s.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-medium text-white truncate max-w-xs">{s.title}</p>
                      <p className="text-xs text-gray-500">{s.category}</p>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-gray-300">
                      {s.artist?.name ?? s.group?.name ?? '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', statusColors[s.status] ?? 'bg-gray-500/20 text-gray-300')}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        {s.status !== 'PUBLISHED' && (
                          <button
                            onClick={() => publishMutation.mutate(s.id)}
                            className="p-1.5 text-green-400 hover:bg-green-500/20 rounded-lg transition-colors"
                            title="Publish"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <Link
                          href={`/admin/songs/${s.id}/edit`}
                          className="p-1.5 text-blue-400 hover:bg-blue-500/20 rounded-lg transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                        {s.status !== 'ARCHIVED' && (
                          <button
                            onClick={() => { if (confirm('Archive this song?')) archiveMutation.mutate(s.id); }}
                            className="p-1.5 text-red-400 hover:bg-red-500/20 rounded-lg transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data && data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <span className="text-sm text-gray-400">Page {page} of {data.pagination.totalPages}</span>
              <Button size="sm" variant="secondary" disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
