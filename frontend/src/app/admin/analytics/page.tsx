'use client';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, Play, Download, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatNumber } from '@/lib/utils';
import type { Song } from '@/types';

interface AnalyticsData {
  mostPlayedSongs: Array<Song & { playCount: number }>;
  mostDownloadedSongs: Array<Song & { downloadCount: number }>;
  activeUsersCount: number;
  dailyPlayCounts: Array<{ date: string; count: number }>;
}

export default function AdminAnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'analytics'],
    queryFn: async () => {
      const res = await api.get<{ success: boolean; data: AnalyticsData }>('/admin/analytics');
      return res.data.data;
    },
    staleTime: 1000 * 60 * 5,
  });

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Analytics</h1>
        <p className="text-gray-400 text-sm mt-1">Platform usage and trends</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><LoadingSpinner size="lg" /></div>
      ) : (
        <div className="space-y-6">
          {/* Active users */}
          {data && (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-400" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{formatNumber(data.activeUsersCount)}</p>
                <p className="text-sm text-gray-400">Active Users</p>
              </div>
            </div>
          )}

          {/* Daily play chart */}
          {data?.dailyPlayCounts && data.dailyPlayCounts.length > 0 && (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-primary-400" />
                <h2 className="text-sm font-bold text-white">Daily Plays (Last 30 days)</h2>
              </div>
              <div className="flex items-end gap-1 h-24">
                {(() => {
                  const max = Math.max(...data.dailyPlayCounts.map((d) => d.count), 1);
                  return data.dailyPlayCounts.map((d) => (
                    <div
                      key={d.date}
                      title={`${d.date}: ${d.count}`}
                      className="flex-1 bg-primary-600/70 hover:bg-primary-500 rounded-t-sm transition-colors cursor-pointer"
                      style={{ height: `${Math.max(4, (d.count / max) * 96)}px` }}
                    />
                  ));
                })()}
              </div>
            </div>
          )}

          {/* Most played */}
          {data?.mostPlayedSongs && (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Play className="w-4 h-4 text-primary-400" />
                <h2 className="text-sm font-bold text-white">Most Played Songs</h2>
              </div>
              <div className="space-y-3">
                {data.mostPlayedSongs.slice(0, 5).map((s, i) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <span className="text-xs font-bold text-gray-500 w-5">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{s.title}</p>
                      <p className="text-xs text-gray-400 truncate">{s.artist?.name ?? '—'}</p>
                    </div>
                    <span className="text-xs text-primary-400 font-semibold">{formatNumber(s.playCount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Most downloaded */}
          {data?.mostDownloadedSongs && (
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Download className="w-4 h-4 text-yellow-400" />
                <h2 className="text-sm font-bold text-white">Most Downloaded Songs</h2>
              </div>
              <div className="space-y-3">
                {data.mostDownloadedSongs.slice(0, 5).map((s, i) => (
                  <div key={s.id} className="flex items-center gap-3">
                    <span className="text-xs font-bold text-gray-500 w-5">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white truncate">{s.title}</p>
                      <p className="text-xs text-gray-400 truncate">{s.artist?.name ?? '—'}</p>
                    </div>
                    <span className="text-xs text-yellow-400 font-semibold">{formatNumber(s.downloadCount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
