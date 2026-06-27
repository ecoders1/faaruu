import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Song, SongFilters, PaginatedResponse, ApiResponse } from '@/types';

// ─────────────────────────────────────────────
// Query keys
// ─────────────────────────────────────────────

export const songKeys = {
  all: ['songs'] as const,
  lists: () => [...songKeys.all, 'list'] as const,
  list: (filters: SongFilters) => [...songKeys.lists(), filters] as const,
  detail: (id: string) => [...songKeys.all, 'detail', id] as const,
  popular: () => [...songKeys.all, 'popular'] as const,
  recent: () => [...songKeys.all, 'recent'] as const,
  recommended: () => [...songKeys.all, 'recommended'] as const,
  favorites: () => [...songKeys.all, 'favorites'] as const,
  continueListening: () => [...songKeys.all, 'continue-listening'] as const,
};

// ─────────────────────────────────────────────
// Hooks
// ─────────────────────────────────────────────

export function useSongs(filters: SongFilters = {}) {
  return useQuery({
    queryKey: songKeys.list(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          params.set(k, String(v));
        }
      });
      const res = await api.get<PaginatedResponse<Song>>(`/songs?${params.toString()}`);
      return res.data;
    },
    placeholderData: (prev) => prev,
  });
}

export function useSong(id: string) {
  return useQuery({
    queryKey: songKeys.detail(id),
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ song: Song }>>(`/songs/${id}`);
      return res.data.data.song;
    },
    enabled: !!id,
  });
}

export function usePopularSongs(limit = 10) {
  return useQuery({
    queryKey: [...songKeys.popular(), limit],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(`/songs/popular?limit=${limit}`);
      return res.data.data.items;
    },
    staleTime: 1000 * 60 * 10,
  });
}

export function useRecentlyAdded(limit = 10) {
  return useQuery({
    queryKey: [...songKeys.recent(), limit],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(`/songs/recently-added?limit=${limit}`);
      return res.data.data.items;
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useRecommendedSongs(limit = 10) {
  return useQuery({
    queryKey: [...songKeys.recommended(), limit],
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>(`/songs/recommended?limit=${limit}`);
      return res.data.data.items;
    },
    staleTime: 1000 * 60 * 10,
  });
}

export function useFavorites() {
  return useQuery({
    queryKey: songKeys.favorites(),
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>('/songs/favorites');
      return res.data.data.items;
    },
  });
}

export function useContinueListening() {
  return useQuery({
    queryKey: songKeys.continueListening(),
    queryFn: async () => {
      const res = await api.get<ApiResponse<{ items: Song[] }>>('/songs/continue-listening');
      return res.data.data.items;
    },
    staleTime: 1000 * 60 * 2,
  });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (songId: string) => {
      const res = await api.post(`/songs/${songId}/favorite`);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: songKeys.favorites() });
      qc.invalidateQueries({ queryKey: songKeys.lists() });
    },
  });
}

export function useUpdatePosition() {
  return useMutation({
    mutationFn: async ({ songId, position }: { songId: string; position: number }) => {
      await api.post(`/songs/${songId}/position`, { position });
    },
  });
}
