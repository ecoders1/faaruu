'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Music2 } from 'lucide-react';

export default function SplashPage() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => router.replace('/home'), 2500);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="min-h-screen bg-apostolic-dark flex flex-col items-center justify-center gap-6 select-none">
      {/* Logo */}
      <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-2xl shadow-primary-900/40">
        <Music2 className="w-12 h-12 text-white" />
      </div>

      {/* Title */}
      <div className="text-center">
        <h1 className="text-2xl font-bold text-white tracking-tight">Apostolic Songs</h1>
        <p className="text-primary-400 text-sm mt-1 font-medium">Afaan Oromo</p>
      </div>

      {/* Loading animation */}
      <div className="flex items-center gap-2 mt-4">
        <div className="w-2 h-2 rounded-full bg-primary-500 animate-bounce [animation-delay:-0.3s]" />
        <div className="w-2 h-2 rounded-full bg-primary-400 animate-bounce [animation-delay:-0.15s]" />
        <div className="w-2 h-2 rounded-full bg-primary-300 animate-bounce" />
      </div>
    </div>
  );
}
