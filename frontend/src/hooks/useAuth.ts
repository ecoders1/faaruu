import { useAuthStore } from '@/store/authStore';
import { useCallback } from 'react';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

export function useAuth() {
  const { user, isAuthenticated, accessToken, login, logout: storeLogout, updateUser } = useAuthStore();

  const logout = useCallback(async () => {
    try {
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) {
        await api.post('/auth/logout', { refreshToken });
      }
    } catch {
      // ignore – still clear local state
    } finally {
      storeLogout();
    }
  }, [storeLogout]);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      updateUser(res.data.data.user);
    } catch {
      // ignore
    }
  }, [updateUser]);

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';
  const isModerator = user?.role === 'MODERATOR' || isAdmin;
  const isArtist = user?.role === 'ARTIST' || isModerator;

  return {
    user,
    isAuthenticated,
    accessToken,
    isAdmin,
    isModerator,
    isArtist,
    login,
    logout,
    updateUser,
    refreshProfile,
  };
}
