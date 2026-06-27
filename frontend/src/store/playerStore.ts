import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Song, RepeatMode } from '@/types';

interface PlayerState {
  currentSong: Song | null;
  queue: Song[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  playbackSpeed: number;
  miniPlayerVisible: boolean;
  sleepTimerMinutes: number | null;

  // Actions
  playSong: (song: Song, queue?: Song[]) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  next: () => void;
  prev: () => void;
  seek: (time: number) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setSpeed: (speed: number) => void;
  addToQueue: (song: Song) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  setMiniPlayerVisible: (visible: boolean) => void;
  setSleepTimer: (minutes: number | null) => void;
  setIsPlaying: (playing: boolean) => void;
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      currentSong: null,
      queue: [],
      queueIndex: 0,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 0.8,
      isMuted: false,
      isShuffle: false,
      repeatMode: 'none',
      playbackSpeed: 1,
      miniPlayerVisible: false,
      sleepTimerMinutes: null,

      playSong: (song, queue) => {
        const newQueue = queue || get().queue;
        const idx = newQueue.findIndex((s) => s.id === song.id);
        set({
          currentSong: song,
          queue: newQueue,
          queueIndex: idx >= 0 ? idx : 0,
          isPlaying: true,
          currentTime: 0,
          miniPlayerVisible: true,
        });
      },

      pause: () => set({ isPlaying: false }),
      resume: () => set({ isPlaying: true }),

      stop: () =>
        set({
          isPlaying: false,
          currentTime: 0,
          miniPlayerVisible: false,
        }),

      next: () => {
        const { queue, queueIndex, isShuffle, repeatMode } = get();
        if (!queue.length) return;

        let nextIndex: number;
        if (isShuffle) {
          nextIndex = Math.floor(Math.random() * queue.length);
        } else if (queueIndex < queue.length - 1) {
          nextIndex = queueIndex + 1;
        } else if (repeatMode === 'all') {
          nextIndex = 0;
        } else {
          return; // End of queue
        }

        set({
          currentSong: queue[nextIndex],
          queueIndex: nextIndex,
          isPlaying: true,
          currentTime: 0,
        });
      },

      prev: () => {
        const { queue, queueIndex, currentTime } = get();
        if (!queue.length) return;

        // If more than 3 seconds in, restart current song
        if (currentTime > 3) {
          set({ currentTime: 0 });
          return;
        }

        const prevIndex = queueIndex > 0 ? queueIndex - 1 : 0;
        set({
          currentSong: queue[prevIndex],
          queueIndex: prevIndex,
          isPlaying: true,
          currentTime: 0,
        });
      },

      seek: (time) => set({ currentTime: time }),
      setCurrentTime: (time) => set({ currentTime: time }),
      setDuration: (duration) => set({ duration }),

      setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)), isMuted: false }),

      toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
      toggleShuffle: () => set((s) => ({ isShuffle: !s.isShuffle })),

      toggleRepeat: () =>
        set((s) => ({
          repeatMode:
            s.repeatMode === 'none' ? 'all' : s.repeatMode === 'all' ? 'one' : 'none',
        })),

      setSpeed: (speed) => set({ playbackSpeed: speed }),

      addToQueue: (song) =>
        set((s) => ({
          queue: [...s.queue, song],
          miniPlayerVisible: s.currentSong ? s.miniPlayerVisible : true,
        })),

      removeFromQueue: (index) =>
        set((s) => ({
          queue: s.queue.filter((_, i) => i !== index),
        })),

      clearQueue: () => set({ queue: [], queueIndex: 0 }),

      setMiniPlayerVisible: (visible) => set({ miniPlayerVisible: visible }),
      setSleepTimer: (minutes) => set({ sleepTimerMinutes: minutes }),
      setIsPlaying: (playing) => set({ isPlaying: playing }),
    }),
    {
      name: 'player-storage',
      partialize: (state) => ({
        currentSong: state.currentSong,
        queue: state.queue,
        queueIndex: state.queueIndex,
        volume: state.volume,
        isShuffle: state.isShuffle,
        repeatMode: state.repeatMode,
        playbackSpeed: state.playbackSpeed,
      }),
    },
  ),
);
