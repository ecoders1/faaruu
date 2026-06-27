'use client';
import { useEffect } from 'react';
import { usePlayer } from '@/hooks/usePlayer';

// This component mounts the audio engine in the main layout
export function PlayerProvider({ children }: { children: React.ReactNode }) {
  usePlayer(); // Initializes the audio element and all event listeners
  return <>{children}</>;
}
