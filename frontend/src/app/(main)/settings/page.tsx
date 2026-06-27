'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  User, Moon, Sun, Monitor, Bell, Download, Shield, LogOut,
  ChevronRight, Check,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useThemeStore } from '@/store/themeStore';
import { useOfflineStore } from '@/store/offlineStore';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';
import type { Theme } from '@/types';

const themeOptions: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
  { value: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
  { value: 'system', label: 'System', icon: <Monitor className="w-4 h-4" /> },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SettingsPage() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, setTheme } = useThemeStore();
  const downloadedSongs = useOfflineStore((s) => s.downloadedSongs);
  const removeDownload = useOfflineStore((s) => s.removeDownload);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await logout();
    router.replace('/login');
  };

  const clearOffline = () => {
    downloadedSongs.forEach((s) => removeDownload(s.id));
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-apostolic-dark">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-apostolic-dark/95 backdrop-blur-xl border-b border-gray-100 dark:border-gray-800 px-4 py-3">
        <h1 className="text-lg font-bold text-gray-900 dark:text-white">Settings</h1>
      </div>

      <div className="px-4 py-5 space-y-5 max-w-lg mx-auto">
        {/* Profile */}
        {isAuthenticated && user && (
          <Section title="Account">
            <div className="flex items-center gap-3 p-3 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-lg">
                  {user.fullName[0].toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 dark:text-white truncate">{user.fullName}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user.email}</p>
                <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400 text-xs font-medium capitalize">
                  {user.role.toLowerCase()}
                </span>
              </div>
            </div>
          </Section>
        )}

        {/* Appearance */}
        <Section title="Appearance">
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
            <div className="p-3 border-b border-gray-100 dark:border-gray-700">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Theme</p>
            </div>
            {themeOptions.map(({ value, label, icon }, i) => (
              <button
                key={value}
                onClick={() => setTheme(value)}
                className={`w-full flex items-center gap-3 px-4 py-3 transition-colors ${
                  i < themeOptions.length - 1 ? 'border-b border-gray-100 dark:border-gray-700' : ''
                } ${theme === value ? 'bg-primary-50 dark:bg-primary-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'}`}
              >
                <span className="text-gray-500 dark:text-gray-400">{icon}</span>
                <span className="flex-1 text-sm text-left font-medium text-gray-900 dark:text-white">{label}</span>
                {theme === value && <Check className="w-4 h-4 text-primary-600 dark:text-primary-400" />}
              </button>
            ))}
          </div>
        </Section>

        {/* Offline */}
        <Section title="Offline Music">
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {downloadedSongs.length} song{downloadedSongs.length !== 1 ? 's' : ''} downloaded
                </span>
              </div>
              {downloadedSongs.length > 0 && (
                <button
                  onClick={clearOffline}
                  className="text-xs text-red-500 hover:text-red-700 font-medium"
                >
                  Clear all
                </button>
              )}
            </div>
            {downloadedSongs.length === 0 && (
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Download songs to listen offline. Look for the download icon on song cards.
              </p>
            )}
          </div>
        </Section>

        {/* Admin link */}
        {(user?.role === 'ADMIN' || user?.role === 'SUPERADMIN') && (
          <Section title="Administration">
            <Link
              href="/admin"
              className="flex items-center gap-3 p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              <Shield className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              <span className="flex-1 text-sm font-medium text-gray-900 dark:text-white">Admin Panel</span>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </Link>
          </Section>
        )}

        {/* Account actions */}
        {isAuthenticated ? (
          <Section title="Account">
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
              <Link
                href="/notifications"
                className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                <Bell className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                <span className="flex-1 text-sm font-medium text-gray-900 dark:text-white">Notifications</span>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </Link>
              <Link
                href="/profile"
                className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                <User className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                <span className="flex-1 text-sm font-medium text-gray-900 dark:text-white">Edit Profile</span>
                <ChevronRight className="w-4 h-4 text-gray-400" />
              </Link>
            </div>
            <Button
              variant="danger"
              className="w-full"
              leftIcon={<LogOut className="w-4 h-4" />}
              loading={loggingOut}
              onClick={handleLogout}
            >
              Sign Out
            </Button>
          </Section>
        ) : (
          <Section title="">
            <Link href="/login" className="btn-primary block text-center w-full py-3 rounded-xl">
              Sign In
            </Link>
          </Section>
        )}

        <p className="text-center text-xs text-gray-400 dark:text-gray-600 pb-4">
          Apostolic Songs · Version 1.0.0
        </p>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      {title && <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide px-1">{title}</p>}
      {children}
    </div>
  );
}
