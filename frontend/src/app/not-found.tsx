import Link from 'next/link';
import { Music2, Home } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-apostolic-dark flex flex-col items-center justify-center gap-6 px-4 text-center">
      <div className="w-20 h-20 rounded-2xl bg-primary-900/50 border border-primary-800 flex items-center justify-center">
        <Music2 className="w-10 h-10 text-primary-400" />
      </div>
      <div>
        <h1 className="text-6xl font-black text-white mb-2">404</h1>
        <p className="text-gray-400 text-lg">Page not found</p>
      </div>
      <Link
        href="/home"
        className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold px-6 py-3 rounded-xl transition-colors"
      >
        <Home className="w-4 h-4" />
        Go Home
      </Link>
    </div>
  );
}
