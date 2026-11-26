import { useCallback } from 'react';
import { apiFetch } from "@/lib/api-fetch";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function getSessionId() {
  if (typeof window === 'undefined') return '';
  let sessionId = localStorage.getItem('voltcar_session_id');
  if (!sessionId) {
    sessionId = generateUUID();
    localStorage.setItem('voltcar_session_id', sessionId);
  }
  return sessionId;
}

const favQueryKey = (sessionId: string) => ['/api/favorites', sessionId];

export function useFavorites() {
  const sessionId = getSessionId();
  const queryClient = useQueryClient();

  const { data: favorites = [] } = useQuery<{ id: number }[]>({
    queryKey: favQueryKey(sessionId),
    queryFn: async () => {
      if (!sessionId) return [];
      const r = await apiFetch(`${BASE}/api/favorites?sessionId=${encodeURIComponent(sessionId)}`, {
        credentials: 'include',
      });
      if (!r.ok) return [];
      return r.json();
    },
    enabled: !!sessionId,
    staleTime: 30_000,
  });

  const addMutation = useMutation({
    mutationFn: async (workshopId: number) => {
      const r = await apiFetch(`${BASE}/api/favorites`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workshopId, sessionId }),
      });
      if (!r.ok) throw new Error('Failed to add favorite');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: favQueryKey(sessionId) }),
  });

  const removeMutation = useMutation({
    mutationFn: async (workshopId: number) => {
      const r = await fetch(
        `${BASE}/api/favorites/${workshopId}?sessionId=${encodeURIComponent(sessionId)}`,
        { method: 'DELETE', credentials: 'include' }
      );
      if (!r.ok && r.status !== 204) throw new Error('Failed to remove favorite');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: favQueryKey(sessionId) }),
  });

  const toggleFavorite = useCallback((workshopId: number) => {
    const isFav = favorites.some(w => w.id === workshopId);
    if (isFav) {
      removeMutation.mutate(workshopId);
    } else {
      addMutation.mutate(workshopId);
    }
  }, [favorites, addMutation, removeMutation]);

  const isFavorite = useCallback((workshopId: number) => {
    return favorites.some(w => w.id === workshopId);
  }, [favorites]);

  return {
    favorites,
    toggleFavorite,
    isFavorite,
    isLoading: addMutation.isPending || removeMutation.isPending,
  };
}
