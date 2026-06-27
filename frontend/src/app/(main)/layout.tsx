'use client';
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { BottomNav } from '@/components/layout/BottomNav';
import { MiniPlayer } from '@/components/layout/MiniPlayer';
import { PlayerProvider } from '@/components/player/PlayerProvider';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuthStore();

  // Guard: redirect unauthenticated users away from protected pages
  const publicPaths = ['/home', '/search'];
  const isPublic = publicPaths.some((p) => pathname === p || pathname.startsWith(p + '/'));

  useEffect(() => {
    if (!isAuthenticated && !isPublic) {
      router.replace('/login');
    }
  }, [isAuthenticated, isPublic, router]);

  // Pending users can only view home/search
  useEffect(() => {
    if (isAuthenticated && user?.status === 'PENDING_VERIFICATION' && !isPublic) {
      router.replace('/home');
    }
  }, [isAuthenticated, user?.status, isPublic, router]);

  return (
    <PlayerProvider>
      <div className="flex flex-col min-h-screen bg-gray-50 dark:bg-apostolic-dark">
        {/* Main content with bottom padding for nav + mini player */}
        <main className="flex-1 pb-[148px]">
          {children}
        </main>

        <MiniPlayer />
        <BottomNav />
      </div>
    </PlayerProvider>
  );
}
