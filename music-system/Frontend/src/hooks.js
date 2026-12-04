import { useCallback } from 'react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import { useToast } from './context/ToastContext.jsx';

export function useLike() {
  const { user, setLiked } = useAuth();
  const toast = useToast();
  const isLiked = useCallback((id) => !!user?.likedSongs.includes(id), [user]);

  const toggleLike = useCallback(
    async (song) => {
      const was = !!user?.likedSongs.includes(song._id);
      setLiked(song._id, !was); 
      try {
        const d = await api.post(`/songs/${song._id}/like`);
        setLiked(song._id, d.liked);
        toast(d.liked ? 'Added to Liked songs' : 'Removed from Liked songs');
        return d;
      } catch (e) {
        setLiked(song._id, was);
        toast(e.message, 'error');
      }
    },
    [user, setLiked, toast]
  );
  return { isLiked, toggleLike };
}
