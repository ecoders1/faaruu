'use client';
import { useQuery } from '@tanstack/react-query';
import { Users, Music, Mic2, Download, Play, Clock, TrendingUp, BarChart3 } from 'lucide-react';
import { api } from '@/lib/api';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { formatNumber } from '@/lib/utils';

interface DashboardStats {
  totalUsers: number;
  totalSongs: number;
  totalArtists: number;
  totalGroups: number;
  totalDownloads: number;
  pendingUsers: number;
  totalPlayCount: number;
}

export default function AdminDashboardPage() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: async () => {
      const res = await api.get<{ success: boolean; data: { stats: DashboardStats } }>('/admin/dashboard');
      return res.data.data.stats;
    },
    staleTime: 1000 * 60 * 2,
  });

  const statCards = stats
    ? [
        { label: 'Total Users', value: formatNumber(stats.totalUsers), icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
        { label: 'Total Songs', value: formatNumber(stats.totalSongs), icon: Music, color: 'text-primary-400', bg: 'bg-primary-500/10' },
        { label: 'Artists', value: formatNumber(stats.totalArtists), icon: Mic2, color: 'text-purple-400', bg: 'bg-purple-500/10' },
        { label: 'Downloads', value: formatNumber(stats.totalDownloads), icon: Download, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
        { label: 'Total Plays', value: formatNumber(stats.totalPlayCount), icon: Play, color: 'text-green-400', bg: 'bg-green-500/10' },
        { label: 'Pending Users', value: stats.pendingUsers.toString(), icon: Clock, color: 'text-orange-400', bg: 'bg-orange-500/10' },
      ]
    : [];

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-400 text-sm mt-1">Overview of Apostolic Songs platform</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <LoadingSpinner size="lg" label="Loading stats…" />
        </div>
      ) : (
        <>
          {/* Stats grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {statCards.map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-xs text-gray-400 mt-1">{label}</p>
              </div>
            ))}
          </div>

          {/* Quick links */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-4 h-4 text-primary-400" />
              <h2 className="text-sm font-bold text-white">Quick Actions</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Manage Users', href: '/admin/users', icon: Users },
                { label: 'Manage Songs', href: '/admin/songs', icon: Music },
                { label: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
                { label: 'Settings', href: '/admin/settings', icon: BarChart3 },
              ].map(({ label, href, icon: Icon }) => (
                <a
                  key={href}
                  href={href}
                  className="flex items-center gap-3 p-3 bg-gray-800 hover:bg-gray-700 rounded-xl transition-colors"
                >
                  <Icon className="w-4 h-4 text-primary-400" />
                  <span className="text-sm text-gray-200 font-medium">{label}</span>
                </a>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
