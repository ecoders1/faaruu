'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ListMusic, Trash2 } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import { useAuth } from '@/hooks/useAuth';
import type { Playlist, ApiResponse } from '@/types';

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  description: z.string().max(2000).optional(),
  isPublic: z.boolean().optional(),
});
type FormData = z.infer<typeof schema>;

export default function PlaylistPage() {
  const { isAuthenticated } = useAuth();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);

  const { data: playlists, isLoading } = useQuery({
    queryKey: ['playlists'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Playlist[] }>>('/playlists');
      return res.data.data.items;
    },
    enabled: isAuthenticated,
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      await api.post('/playlists', data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['playlists'] });
      setShowCreate(false);
      reset();
      toast.success('Playlist created');
    },
    onError: () => toast.error('Failed to create playlist'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/playlists/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['playlists'] });
      toast.success('Playlist deleted');
    },
    onError: () => toast.error('Failed to delete'),
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark flex items-center justify-center p-4">
        <div className="text-center">
          <ListMusic className="w-16 h-16 text-gray-200 dark:text-gray-700 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400 mb-4">Sign in to manage your playlists</p>
          <Link href="/login" className="btn-primary px-6 py-2.5 rounded-xl">Sign In</Link>
        </div>
      </div>
    );
  }

  if (isLoading) return <PageLoader />;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-4 py-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-gray-900 dark:text-white">My Playlists</h1>
          <Button
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setShowCreate(true)}
          >
            New
          </Button>
        </div>
      </div>

      <div className="px-4 py-4">
        {playlists && playlists.length > 0 ? (
          <div className="space-y-2">
            {playlists.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
                <Link href={`/playlist/${p.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-secondary-500 to-secondary-700 flex items-center justify-center flex-shrink-0">
                    <ListMusic className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-white truncate">{p.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {p._count?.songs ?? 0} songs · {p.isPublic ? 'Public' : 'Private'}
                    </p>
                  </div>
                </Link>
                <button
                  onClick={() => deleteMutation.mutate(p.id)}
                  className="p-2 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                  aria-label="Delete playlist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <ListMusic className="w-16 h-16 text-gray-200 dark:text-gray-700 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400 mb-2">No playlists yet</p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mb-6">Create one to organize your favorite songs</p>
            <Button leftIcon={<Plus className="w-4 h-4" />} onClick={() => setShowCreate(true)}>
              Create Playlist
            </Button>
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal isOpen={showCreate} onClose={() => { setShowCreate(false); reset(); }} title="New Playlist">
        <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
          <Input
            label="Name"
            placeholder="My playlist"
            error={errors.name?.message}
            {...register('name')}
          />
          <Input
            label="Description (optional)"
            placeholder="About this playlist"
            error={errors.description?.message}
            {...register('description')}
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 rounded" {...register('isPublic')} />
            <span className="text-sm text-gray-700 dark:text-gray-300">Make public</span>
          </label>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" className="flex-1" type="button" onClick={() => { setShowCreate(false); reset(); }}>
              Cancel
            </Button>
            <Button className="flex-1" type="submit" loading={isSubmitting}>
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
