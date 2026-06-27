import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Song } from '@/types';

const DB_NAME = 'apostolic-songs-offline';
const STORE_NAME = 'audio-blobs';
const DB_VERSION = 1;

// ─────────────────────────────────────────────
// IndexedDB helpers
// ─────────────────────────────────────────────

async function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBlob(songId: string, blob: Blob): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(blob, songId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getAudioBlob(songId: string): Promise<Blob | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(songId);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteAudioBlob(songId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(songId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function getStorageUsage(): Promise<number> {
  if (typeof navigator !== 'undefined' && 'storage' in navigator) {
    const { usage } = await navigator.storage.estimate();
    return usage ?? 0;
  }
  return 0;
}

// ─────────────────────────────────────────────
// Zustand store (metadata only – blobs in IDB)
// ─────────────────────────────────────────────

interface OfflineState {
  downloadedSongs: Song[];
  downloadingIds: string[];
  addDownload: (song: Song) => void;
  removeDownload: (songId: string) => void;
  isDownloaded: (songId: string) => boolean;
  addDownloading: (songId: string) => void;
  removeDownloading: (songId: string) => void;
  isDownloading: (songId: string) => boolean;
}

export const useOfflineStore = create<OfflineState>()(
  persist(
    (set, get) => ({
      downloadedSongs: [],
      downloadingIds: [],

      addDownload: (song) =>
        set((s) => ({
          downloadedSongs: s.downloadedSongs.some((d) => d.id === song.id)
            ? s.downloadedSongs
            : [...s.downloadedSongs, song],
        })),

      removeDownload: (songId) =>
        set((s) => ({
          downloadedSongs: s.downloadedSongs.filter((d) => d.id !== songId),
        })),

      isDownloaded: (songId) => get().downloadedSongs.some((d) => d.id === songId),

      addDownloading: (songId) =>
        set((s) => ({ downloadingIds: [...s.downloadingIds, songId] })),

      removeDownloading: (songId) =>
        set((s) => ({ downloadingIds: s.downloadingIds.filter((id) => id !== songId) })),

      isDownloading: (songId) => get().downloadingIds.includes(songId),
    }),
    {
      name: 'offline-storage',
      partialize: (state) => ({ downloadedSongs: state.downloadedSongs }),
    },
  ),
);
