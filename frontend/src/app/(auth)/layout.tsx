import { Music2 } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-apostolic-dark via-apostolic-navy/30 to-apostolic-dark flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-xl shadow-primary-900/40 mb-3">
            <Music2 className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-xl font-bold text-white">Apostolic Songs</h1>
          <p className="text-primary-400 text-xs mt-0.5">Afaan Oromo</p>
        </div>

        {/* Card */}
        <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-2xl shadow-black/40 p-6">
          {children}
        </div>
      </div>
    </div>
  );
}
