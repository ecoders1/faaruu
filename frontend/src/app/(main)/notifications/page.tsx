'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Bell, Check, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { PageLoader } from '@/components/ui/LoadingSpinner';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import type { Notification, ApiResponse } from '@/types';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const typeColors: Record<string, string> = {
  INFO: 'bg-blue-500',
  SUCCESS: 'bg-green-500',
  WARNING: 'bg-yellow-500',
  ERROR: 'bg-red-500',
  NEW_SONG: 'bg-primary-500',
  NEW_ALBUM: 'bg-secondary-500',
  SYSTEM: 'bg-gray-500',
};

export default function NotificationsPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const qc = useQueryClient();

  const { data: notifications, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Notification[] }>>('/notifications?limit=50');
      return res.data.data.items;
    },
    enabled: isAuthenticated,
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      await api.post('/notifications/read', { all: true });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('All marked as read');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/notifications/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unreadCount = notifications?.filter((n) => !n.read).length ?? 0;

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 dark:text-gray-400">Sign in to view notifications</p>
      </div>
    );
  }

  if (isLoading) return <PageLoader />;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-4 py-3">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-700 dark:text-gray-200" />
          </button>
          <div className="flex-1">
            <h1 className="font-bold text-gray-900 dark:text-white">Notifications</h1>
            {unreadCount > 0 && (
              <p className="text-xs text-gray-500 dark:text-gray-400">{unreadCount} unread</p>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<Check className="w-3.5 h-3.5" />}
              onClick={() => markAllMutation.mutate()}
              loading={markAllMutation.isPending}
            >
              Mark all read
            </Button>
          )}
        </div>
      </div>

      <div className="px-4 py-4">
        {notifications && notifications.length > 0 ? (
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={cn(
                  'flex items-start gap-3 p-4 rounded-2xl border transition-colors',
                  n.read
                    ? 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700'
                    : 'bg-primary-50 dark:bg-primary-900/10 border-primary-200 dark:border-primary-800/30',
                )}
              >
                <div className={cn('w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0', typeColors[n.type] ?? 'bg-gray-400')} />
                <div className="flex-1 min-w-0">
                  <p className={cn('text-sm font-semibold', n.read ? 'text-gray-700 dark:text-gray-300' : 'text-gray-900 dark:text-white')}>
                    {n.title}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">{n.message}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </p>
                </div>
                <button
                  onClick={() => deleteMutation.mutate(n.id)}
                  className="p-1.5 text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                  aria-label="Delete notification"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <Bell className="w-14 h-14 text-gray-200 dark:text-gray-700 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No notifications yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
